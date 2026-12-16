// src/platform/pages/documents/DocumentsPage.jsx
import { useState } from 'react';
import {
  FileText,
  FolderPlus,
  Folder,
  Upload,
  Home,
  ChevronRight,
} from 'lucide-react';

import { useDocuments, useFolders } from '../../../hooks/queries/useDocumentsQuery';
import { useHasPermission } from '../../../hooks/usePermission';

import { Card } from '../../../shared/components/ui/Card';
import { Button } from '../../../shared/components/ui/Button';
import { EmptyState } from '../../../shared/components/ui/EmptyState';
import { Skeleton } from '../../../shared/components/ui/Skeleton';

import { DocumentRow } from './components/DocumentRow';
import { CreateFolderDialog } from './components/CreateFolderDialog';
import { UploadDocumentDialog } from './components/UploadDocumentDialog';
import { FolderTree } from './components/FolderTree';

export default function DocumentsPage() {
  const has = useHasPermission();
  const canCreate = has('document.create');
  const canDelete = has('document.delete');

  const [selectedFolderId, setSelectedFolderId] = useState(null); // null = root
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);

  const folders = useFolders({});
  const documents = useDocuments({
    folder_id: selectedFolderId || undefined,
    page: 1,
    page_size: 100,
  });

  const currentFolder = (folders.data ?? []).find(
    (f) => (f._id || f.id) === selectedFolderId,
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-md bg-brand-50 flex items-center justify-center">
            <FileText size={20} className="text-brand-700" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-navy-900">Documents</h1>
            <p className="text-sm text-ink-500">
              Organize files into folders. All uploads are encrypted at rest.
            </p>
          </div>
        </div>

        {canCreate && (
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setCreateFolderOpen(true)}>
              <FolderPlus size={14} className="mr-1" /> New folder
            </Button>
            <Button onClick={() => setUploadOpen(true)}>
              <Upload size={14} className="mr-1" /> Upload
            </Button>
          </div>
        )}
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-4">
        {/* Sidebar: folder tree */}
        <Card>
          <div className="p-3 border-b border-ink-200">
            <button
              type="button"
              onClick={() => setSelectedFolderId(null)}
              className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-sm transition ${
                selectedFolderId === null
                  ? 'bg-brand-50 text-brand-700 font-medium'
                  : 'text-ink-700 hover:bg-ink-100'
              }`}
            >
              <Home size={14} />
              All documents
            </button>
          </div>

          <div className="p-2 max-h-[520px] overflow-y-auto">
            {folders.isLoading ? (
              <div className="space-y-2 p-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-8" />
                ))}
              </div>
            ) : (
              <FolderTree
                folders={folders.data ?? []}
                selectedId={selectedFolderId}
                onSelect={setSelectedFolderId}
              />
            )}
          </div>
        </Card>

        {/* Main: documents */}
        <Card>
          {/* Breadcrumb */}
          <div className="px-4 py-3 border-b border-ink-200 flex items-center gap-1 text-sm text-ink-600 flex-wrap">
            <button
              type="button"
              onClick={() => setSelectedFolderId(null)}
              className="hover:text-navy-900"
            >
              All documents
            </button>
            {currentFolder && (
              <>
                <ChevronRight size={14} className="text-ink-500" />
                <span className="font-medium text-navy-900">
                  {currentFolder.name}
                </span>
              </>
            )}
          </div>

          {/* List */}
          {documents.isLoading ? (
            <div className="p-4 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-14" />
              ))}
            </div>
          ) : (documents.data?.items ?? []).length === 0 ? (
            <EmptyState
              icon={Folder}
              title={
                currentFolder
                  ? `"${currentFolder.name}" is empty`
                  : 'No documents yet'
              }
              description={
                canCreate
                  ? 'Upload your first document to get started.'
                  : 'Documents you have access to will appear here.'
              }
              action={
                canCreate ? (
                  <Button onClick={() => setUploadOpen(true)}>
                    <Upload size={14} className="mr-1" /> Upload document
                  </Button>
                ) : null
              }
            />
          ) : (
            <ul className="divide-y divide-ink-100">
              {(documents.data?.items ?? []).map((doc) => (
                <DocumentRow
                  key={doc._id || doc.id}
                  document={doc}
                  canDelete={canDelete}
                />
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Dialogs */}
      <CreateFolderDialog
        open={createFolderOpen}
        onClose={() => setCreateFolderOpen(false)}
        parentId={selectedFolderId}
      />
      <UploadDocumentDialog
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        folderId={selectedFolderId}
      />
    </div>
  );
}