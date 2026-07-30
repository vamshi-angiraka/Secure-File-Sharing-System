import React from "react";

const CATEGORIES = ["all", "Documents", "Images", "Videos", "Audio", "Spreadsheets", "Archives", "Code", "Other"];

export default function CategoryTabs({ active, onChange }) {
  return (
    <div className="category-tabs" role="tablist" aria-label="Filter by category">
      {CATEGORIES.map((c) => (
        <button
          key={c}
          type="button"
          role="tab"
          aria-selected={active === c}
          className={`category-tabs__tab${active === c ? " category-tabs__tab--active" : ""}`}
          onClick={() => onChange(c)}
        >
          {c === "all" ? "All" : c}
        </button>
      ))}
    </div>
  );
}
