import { useCallback, useEffect, useMemo, useState } from "react";
import * as api from "../services/filesApi";

const PAGE_SIZE = 10;

export default function useMyFiles() {
  const [files, setFiles] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [folders, setFolders] = useState([]);
  const [stats, setStats] = useState({
    usedBytes: 0, totalBytes: 0, remainingBytes: 0, usedPercent: 0, fileCount: 0, folderCount: 0,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [activeFolderId, setActiveFolderId] = useState(null); // null = "All files"
  const [activeCategory, setActiveCategory] = useState("all");
  const [starredOnly, setStarredOnly] = useState(false);
  const [trashedOnly, setTrashedOnly] = useState(false);
  const [sortBy, setSortBy] = useState("created");
  const [page, setPage] = useState(1);

  const hasActiveFilters = Boolean(searchQuery || activeCategory !== "all" || starredOnly);

  const refreshFolders = useCallback(async () => {
    const data = await api.listFolders();
    setFolders(data);
  }, []);

  const refreshStats = useCallback(async () => {
    const data = await api.getStats();
    setStats(data);
  }, []);

  const refreshFiles = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { files: data, pagination } = await api.listFiles({
        search: searchQuery,
        folderId: trashedOnly ? null : activeFolderId,
        category: activeCategory,
        starred: starredOnly,
        trashed: trashedOnly,
        sortBy,
        page,
        pageSize: PAGE_SIZE,
      });
      setFiles(data);
      setTotalCount(pagination.total_items);
      setTotalPages(pagination.total_pages);
    } catch (err) {
      setError(err.message || "Couldn't load files");
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery, activeFolderId, activeCategory, starredOnly, trashedOnly, sortBy, page]);

  useEffect(() => {
    refreshFiles();
  }, [refreshFiles]);

  useEffect(() => {
    refreshFolders();
    refreshStats();
  }, [refreshFolders, refreshStats]);

  // Reset to page 1 whenever a filter changes.
  useEffect(() => {
    setPage(1);
  }, [searchQuery, activeFolderId, activeCategory, starredOnly, trashedOnly, sortBy]);

  const selectFolder = useCallback((folderId) => {
    setTrashedOnly(false);
    setStarredOnly(false);
    setActiveFolderId(folderId);
  }, []);

  const selectTrash = useCallback(() => {
    setTrashedOnly(true);
    setStarredOnly(false);
    setActiveFolderId(null);
  }, []);

  const selectStarred = useCallback(() => {
    setStarredOnly(true);
    setTrashedOnly(false);
    setActiveFolderId(null);
  }, []);

  const clearFilters = useCallback(() => {
    setSearchQuery("");
    setActiveCategory("all");
    setStarredOnly(false);
  }, []);

  // --- Mutations (each refreshes the affected data) ------------------------

  const upload = useCallback(async (fileList, folderId) => {
    const targetFolder = folderId !== undefined ? folderId : (trashedOnly ? null : activeFolderId);
    for (const file of Array.from(fileList)) {
      await api.uploadFile(file, targetFolder);
    }
    await Promise.all([refreshFiles(), refreshStats(), refreshFolders()]);
  }, [activeFolderId, trashedOnly, refreshFiles, refreshStats, refreshFolders]);

  const rename = useCallback(async (id, name) => {
    await api.renameFile(id, name);
    await refreshFiles();
  }, [refreshFiles]);

  const move = useCallback(async (id, folderId) => {
    await api.moveFile(id, folderId);
    await Promise.all([refreshFiles(), refreshFolders()]);
  }, [refreshFiles, refreshFolders]);

  const star = useCallback(async (id) => {
    await api.toggleStar(id);
    await refreshFiles();
  }, [refreshFiles]);

  const trash = useCallback(async (id) => {
    await api.trashFile(id);
    await Promise.all([refreshFiles(), refreshStats(), refreshFolders()]);
  }, [refreshFiles, refreshStats, refreshFolders]);

  const permanentlyDelete = useCallback(async (id) => {
    await api.permanentlyDeleteFile(id);
    await Promise.all([refreshFiles(), refreshStats(), refreshFolders()]);
  }, [refreshFiles, refreshStats, refreshFolders]);

  const restore = useCallback(async (id) => {
    await api.restoreFile(id);
    await Promise.all([refreshFiles(), refreshStats()]);
  }, [refreshFiles, refreshStats]);

  const download = useCallback(async (id, name) => {
    await api.downloadFile(id, name);
    await refreshFiles(); // pick up updated download_count
  }, [refreshFiles]);

  const createFolder = useCallback(async (name) => {
    await api.createFolder(name);
    await refreshFolders();
  }, [refreshFolders]);

  const renameFolder = useCallback(async (id, name) => {
    await api.renameFolder(id, name);
    await refreshFolders();
  }, [refreshFolders]);

  const deleteFolder = useCallback(async (id) => {
    await api.deleteFolder(id);
    if (activeFolderId === id) setActiveFolderId(null);
    await Promise.all([refreshFolders(), refreshFiles()]);
  }, [activeFolderId, refreshFolders, refreshFiles]);

  const createSharedLink = useCallback(async (payload) => {
    return api.createSharedLinkForFile(payload);
  }, []);

  const activeFolderName = useMemo(
    () => folders.find((f) => f.id === activeFolderId)?.name ?? null,
    [folders, activeFolderId]
  );

  return {
    files, totalCount, totalPages, page, setPage,
    folders, stats,
    isLoading, error,
    searchQuery, updateSearch: setSearchQuery,
    activeFolderId, activeFolderName, selectFolder,
    activeCategory, updateCategory: setActiveCategory,
    starredOnly, selectStarred,
    trashedOnly, selectTrash,
    sortBy, updateSort: setSortBy,
    hasActiveFilters, clearFilters,
    upload, rename, move, star, trash, permanentlyDelete, restore, download,
    createFolder, renameFolder, deleteFolder, createSharedLink,
  };
}
