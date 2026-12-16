// src/platform/pages/documents/components/FolderTree.jsx
import { useState, useMemo } from 'react';
import toast from 'react-hot-toast';
import { Folder, FolderOpen, ChevronRight, ChevronDown, Trash2 } from 'lucide-react';
import { useDeleteFolder } from '../../../../hooks/queries/useDocumentsQuery';

function buildTree(folders) {
  const byId = new Map();
  folders.forEach((f) => {
    const id = f._id || f.id;
    byId.set(id, { ...f, _id: id, children: [] });
  });

  const roots = [];
  byId.forEach((node) => {
    const parentId = node.parent_folder_id || null;
    if (parentId && byId.has(parentId)) byId.get(parentId).children.push(node);
    else roots.push(node);
  });

  const sortRecursive = (nodes) => {
    nodes.sort((a, b) =>
      (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }),
    );
    nodes.forEach((n) => sortRecursive(n.children));
  };
  sortRecursive(roots);
  return roots;
}

// function FolderNode({ node, selectedId, onSelect, depth }) {
//   const id = node._id || node.id;
//   const hasChildren = node.children.length > 0;
//   const [open, setOpen] = useState(true);
//   const isSelected = selectedId === id;

//   const remove = useDeleteFolder();

//   const onDelete = (e) => {
//     e.preventDefault();
//     e.stopPropagation();

//     if (!window.confirm(`Delete folder "${node.name}"? This cannot be undone.`)) return;

//     remove.mutate(id, {
//       onSuccess: () => {
//         toast.success('Folder deleted');
//         if (isSelected) onSelect(null);
//       },
//       onError: (err) => {
//         const code = err?.response?.data?.error?.code;
//         const msg = err?.response?.data?.error?.message;
//         if (code === 'validation_error') toast.error(msg || 'Folder is not empty');
//         else toast.error(msg || 'Failed to delete folder');
//       },
//     });
//   };

//   return (
//     <li>
//       <div
//         role="button"
//         tabIndex={0}
//         onClick={() => onSelect(id)}
//         onKeyDown={(e) => {
//           if (e.key === 'Enter' || e.key === ' ') {
//             e.preventDefault();
//             onSelect(id);
//           }
//         }}
//         className={`group flex items-center gap-1 px-2 py-1.5 rounded-md text-sm cursor-pointer transition outline-none focus:ring-2 focus:ring-brand-300 ${
//           isSelected
//             ? 'bg-brand-50 text-brand-700 font-medium'
//             : 'text-ink-700 hover:bg-ink-100'
//         }`}
//         style={{ paddingLeft: `${8 + depth * 12}px` }}
//       >
//         {hasChildren ? (
//           <button
//             type="button"
//             aria-label={open ? 'Collapse folder' : 'Expand folder'}
//             onClick={(e) => {
//               e.stopPropagation();
//               setOpen((v) => !v);
//             }}
//             className="p-0.5 -ml-1 text-ink-500 hover:text-ink-700"
//           >
//             {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
//           </button>
//         ) : (
//           <span className="w-4" />
//         )}

//         {isSelected ? (
//           <FolderOpen size={14} className="shrink-0" />
//         ) : (
//           <Folder size={14} className="shrink-0 text-ink-500" />
//         )}

//         <span className="truncate flex-1">{node.name}</span>

//         <button
//           type="button"
//           title="Delete folder"
//           onClick={onDelete}
//           disabled={remove.isPending}
//           className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 -mr-1 rounded text-ink-500 hover:text-danger-600 disabled:opacity-30 transition"
//         >
//           <Trash2 size={12} />
//         </button>
//       </div>

//       {hasChildren && open && (
//         <ul className="space-y-0.5">
//           {node.children.map((child) => (
//             <FolderNode
//               key={child._id || child.id}
//               node={child}
//               selectedId={selectedId}
//               onSelect={onSelect}
//               depth={depth + 1}
//             />
//           ))}
//         </ul>
//       )}
//     </li>
//   );
// }


function FolderNode({ node, selectedId, onSelect, depth }) {
  const id = node._id || node.id;
  const hasChildren = node.children.length > 0;
  const [open, setOpen] = useState(true);
  const isSelected = selectedId === id;

  const remove = useDeleteFolder();

  const onDelete = (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (!window.confirm(`Delete folder "${node.name}"? This cannot be undone.`)) return;

    remove.mutate(id, {
      onSuccess: () => {
        toast.success('Folder deleted');
        if (isSelected) onSelect(null);
      },
        onError: (err) => {
        const res = err?.response?.data || {};
        const msg =
            res?.error?.message ||
            res?.message ||
            res?.error?.detail ||
            err?.message ||
            'Failed to delete folder';
        toast.error(msg);
        },
    });
  };

  return (
    <li>
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelect(id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(id);
          }
        }}
        className={`group flex items-center gap-1 px-2 py-1.5 rounded-md text-sm cursor-pointer transition outline-none focus:ring-2 focus:ring-brand-300 ${
          isSelected
            ? 'bg-brand-50 text-brand-700 font-medium'
            : 'text-ink-700 hover:bg-ink-100'
        }`}
        style={{ paddingLeft: `${8 + depth * 12}px` }}
      >
        {hasChildren ? (
          <button
            type="button"
            aria-label={open ? 'Collapse folder' : 'Expand folder'}
            onClick={(e) => {
              e.stopPropagation();
              setOpen((v) => !v);
            }}
            className="p-0.5 -ml-1 text-ink-500 hover:text-ink-700"
          >
            {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          </button>
        ) : (
          <span className="w-4" />
        )}

        {isSelected ? (
          <FolderOpen size={14} className="shrink-0" />
        ) : (
          <Folder size={14} className="shrink-0 text-ink-500" />
        )}

        <span className="truncate flex-1">{node.name}</span>

        <button
          type="button"
          title="Delete folder"
          onClick={onDelete}
          disabled={remove.isPending}
          className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 -mr-1 rounded text-ink-500 hover:text-danger-600 disabled:opacity-30 transition"
        >
          <Trash2 size={12} />
        </button>
      </div>

      {hasChildren && open && (
        <ul className="space-y-0.5">
          {node.children.map((child) => (
            <FolderNode
              key={child._id || child.id}
              node={child}
              selectedId={selectedId}
              onSelect={onSelect}
              depth={depth + 1}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export function FolderTree({ folders = [], selectedId = null, onSelect }) {
  const tree = useMemo(() => buildTree(folders), [folders]);

  if (!folders || folders.length === 0) {
    return (
      <div className="px-2 py-3 text-xs text-ink-500 italic">
        No folders yet.
      </div>
    );
  }

  return (
    <ul className="space-y-0.5">
      {tree.map((node) => (
        <FolderNode
          key={node._id || node.id}
          node={node}
          selectedId={selectedId}
          onSelect={onSelect}
          depth={0}
        />
      ))}
    </ul>
  );
}