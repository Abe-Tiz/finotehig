import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  useCourse, useCreateCourse, useUpdateCourse, usePublishCourse,
} from '../../../hooks/queries/useCoursesQuery';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';

export default function CourseEditorPage() {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();

  const existing = useCourse(isNew ? undefined : id);
  const create = useCreateCourse();
  const update = useUpdateCourse();
  const publish = usePublishCourse();

  const [form, setForm] = useState({
    title: '', summary: '', description: '', category: '', price_minor: 0, is_free: true,
  });

  useEffect(() => {
    if (existing.data) setForm((f) => ({ ...f, ...existing.data }));
  }, [existing.data]);

  const onSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = isNew
        ? await create.mutateAsync(form)
        : await update.mutateAsync({ id, body: form });
      const newId = res?.data?.data?.id || res?.data?.data?._id || id;
      toast.success(isNew ? 'Course created' : 'Saved');
      navigate(`/app/courses/${newId}`);
    } catch (err) { toast.error(err?.message || 'Failed to save'); }
  };

  const onPublish = async () => {
    try {
      await publish.mutateAsync(id);
      toast.success('Published');
    } catch (err) { toast.error(err?.message || 'Failed to publish'); }
  };

  return (
    <form onSubmit={onSubmit} className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold text-navy-900">{isNew ? 'New course' : 'Edit course'}</h1>

      <div className="card card-body space-y-4">
        <Input placeholder="Course title" value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })} required />

        <Input placeholder="Summary (shown on catalog)" value={form.summary}
          onChange={(e) => setForm({ ...form, summary: e.target.value })} />

        <textarea className="input min-h-[200px]" placeholder="Full description"
          value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />

        <div className="grid grid-cols-2 gap-4">
          <Input placeholder="Category" value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })} />
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={form.is_free}
              onChange={(e) => setForm({ ...form, is_free: e.target.checked })} />
            <span>Free course</span>
          </label>
        </div>

        {!form.is_free && (
          <div>
            <label className="label">Price (minor units)</label>
            <Input type="number" min="0" value={form.price_minor}
              onChange={(e) => setForm({ ...form, price_minor: Number(e.target.value) })} />
          </div>
        )}

        <div className="flex gap-2">
          <Button type="submit" disabled={create.isPending || update.isPending}>Save</Button>
          {!isNew && <Button type="button" variant="primary" onClick={onPublish}>Publish</Button>}
          <Button type="button" variant="ghost" onClick={() => navigate(-1)}>Cancel</Button>
        </div>
      </div>
    </form>
  );
}