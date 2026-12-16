import { useState } from 'react';
import { Layers, Plus, Trash2, Edit, ChevronLeft } from 'lucide-react'; // ★ Added ChevronLeft
import { Link } from 'react-router-dom'; // ★ Added Link
import toast from 'react-hot-toast';
import { useLegalCategories, useCreateCategory, useDeleteCategory, useUpdateCategory } from '../../../../hooks/queries/useLegalDocumentsQuery';
import { SmartTable } from '../../../../shared/components/ui/SmartTable';
import { Button } from '../../../../shared/components/ui/Button';
import { Input } from '../../../../shared/components/ui/Input';
import { Modal } from '../../../../shared/components/ui/Modal';

export default function ManageCategoriesPage() {
  const { data: categories, isLoading } = useLegalCategories();
  const createCat = useCreateCategory();
  const updateCat = useUpdateCategory();
  const deleteCat = useDeleteCategory();

  const [isOpen, setIsOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', description: '' });

  const openNew = () => { setEditing(null); setForm({ name: '', description: '' }); setIsOpen(true); };
  const openEdit = (row) => { setEditing(row); setForm(row); setIsOpen(true); };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    const payload = {
      name: form.name,
      description: form.description
    };

    if (editing) {
      updateCat.mutate({ id: editing._id, body: payload }, { 
        onSuccess: () => { toast.success('Updated'); setIsOpen(false); } 
      });
    } else {
      createCat.mutate(payload, { 
        onSuccess: () => { toast.success('Created'); setIsOpen(false); } 
      });
    }
  };

  const columns = [
    { key: 'name', label: 'Category Name', render: (val) => <span className="font-bold">{val}</span> },
    { key: 'description', label: 'Description', render: (val) => val || '—' },
  ];

  return (
    <div className="max-w-[1000px] mx-auto p-8 space-y-6">
      {/* Header with Back Button */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-4">
          <Link to="/app/legal-library">
            <Button variant="ghost" className="w-10 h-10 p-0 rounded-full border border-slate-200 text-slate-600 hover:bg-slate-100" title="Back to Library">
              <ChevronLeft size={20} />
            </Button>
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Layers className="text-brand-700" /> Manage Categories
          </h1>
        </div>
        
        <Button onClick={openNew} className="bg-brand-500 hover:bg-brand-600 text-white shadow-sm">
          <Plus size={16} className="mr-2"/> New Category
        </Button>
      </div>

      <SmartTable
        columns={columns}
        data={categories || []}
        isLoading={isLoading}
        emptyStateTitle="No categories yet"
        emptyStateDescription="Create a category to organize your documents."
        renderActions={(row) => (
          <div className="flex gap-2 justify-end">
            <Button variant="ghost" onClick={() => openEdit(row)} className="text-brand-700 h-8">
              <Edit size={14} />
            </Button>
            <Button variant="ghost" onClick={() => {
              if (window.confirm('Delete this category?')) deleteCat.mutate(row._id);
            }} className="text-rose-600 h-8">
              <Trash2 size={14} />
            </Button>
          </div>
        )}
      />

      <Modal open={isOpen} onClose={() => setIsOpen(false)} title={editing ? 'Edit Category' : 'New Category'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">Name</label>
            <Input placeholder="e.g. Proclamation" value={form.name} onChange={e => setForm({...form, name: e.target.value})} required />
          </div>
          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">Description</label>
            <Input placeholder="Optional description" value={form.description} onChange={e => setForm({...form, description: e.target.value})} />
          </div>
          <Button type="submit" className="w-full bg-brand-500 hover:bg-brand-600 text-white justify-center">
            {editing ? 'Save Changes' : 'Create Category'}
          </Button>
        </form>
      </Modal>
    </div>
  );
}