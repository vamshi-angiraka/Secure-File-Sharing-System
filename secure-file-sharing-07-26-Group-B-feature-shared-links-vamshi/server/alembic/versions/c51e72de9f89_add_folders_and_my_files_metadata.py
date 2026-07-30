"""add folders table and My Files metadata columns

Revision ID: c51e72de9f89
Revises: 43fc3e92705f
Create Date: 2026-07-30 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import src.entities.guid


revision: str = 'c51e72de9f89'
down_revision: Union[str, None] = '43fc3e92705f'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'folders',
        sa.Column('id', src.entities.guid.GUID(), nullable=False),
        sa.Column('owner_id', src.entities.guid.GUID(), nullable=False),
        sa.Column('name', sa.String(length=255), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['owner_id'], ['users.id'], ),
        sa.PrimaryKeyConstraint('id'),
    )

    op.add_column('files', sa.Column('folder_id', src.entities.guid.GUID(), nullable=True))
    op.add_column('files', sa.Column('original_filename', sa.String(length=500), nullable=True))
    op.add_column('files', sa.Column('stored_filename', sa.String(length=500), nullable=True))
    op.add_column('files', sa.Column('checksum', sa.String(length=64), nullable=True))
    op.add_column('files', sa.Column('storage_provider', sa.String(length=50), server_default='local', nullable=False))
    op.add_column('files', sa.Column('is_starred', sa.Boolean(), server_default=sa.text('false'), nullable=False))
    op.add_column('files', sa.Column('is_deleted', sa.Boolean(), server_default=sa.text('false'), nullable=False))
    op.add_column('files', sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('files', sa.Column('download_count', sa.Integer(), server_default='0', nullable=False))
    op.add_column('files', sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False))
    op.create_foreign_key('fk_files_folder_id', 'files', 'folders', ['folder_id'], ['id'])

    # Backfill original_filename/stored_filename for any rows created
    # before this migration (e.g. through the pre-existing dev upload
    # endpoint) so every row has consistent, non-null display data.
    op.execute("UPDATE files SET original_filename = file_name WHERE original_filename IS NULL")
    op.execute("UPDATE files SET stored_filename = file_name WHERE stored_filename IS NULL")


def downgrade() -> None:
    op.drop_constraint('fk_files_folder_id', 'files', type_='foreignkey')
    op.drop_column('files', 'updated_at')
    op.drop_column('files', 'download_count')
    op.drop_column('files', 'deleted_at')
    op.drop_column('files', 'is_deleted')
    op.drop_column('files', 'is_starred')
    op.drop_column('files', 'storage_provider')
    op.drop_column('files', 'checksum')
    op.drop_column('files', 'stored_filename')
    op.drop_column('files', 'original_filename')
    op.drop_column('files', 'folder_id')
    op.drop_table('folders')
