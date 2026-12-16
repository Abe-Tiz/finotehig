import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as cApi from '../../api/endpoints/courses';
import { unwrap } from '../../api/types';
import { qk } from '../../api/queryKeys';

/* ─── Course Reads ──────────────────────────────────────────── */
export const useCourses = (params) =>
  useQuery({
    queryKey: qk.courses(params || {}),
    queryFn: async () => {
      // Explicitly route to the authenticated endpoint if mine=true
      if (params?.mine) {
        return unwrap(await cApi.listMyAuthoredCourses(params));
      }
      return unwrap(await cApi.listCourses(params));
    },
  });

export const useCourse = (id) =>
  useQuery({
    queryKey: qk.course(id),
    queryFn: async () => unwrap(await cApi.getCourse(id)),
    enabled: Boolean(id),
  });

export const useCourseForEdit = (id) =>
  useQuery({
    queryKey: ['course', 'edit', id],
    queryFn: async () => unwrap(await cApi.getCourseForEdit(id)),
    enabled: Boolean(id),
  });

export const useMyEnrollments = () =>
  useQuery({
    queryKey: qk.enrollments(),
    queryFn: async () => unwrap(await cApi.listMyEnrollments()),
  });

export const useMyCourseCertificates = () =>
  useQuery({
    queryKey: ['courses', 'certificates', 'me'],
    queryFn: async () => unwrap(await cApi.listMyCertificates()),
  });

export const useQuiz = (moduleId) =>
  useQuery({
    queryKey: ['course', 'quiz', moduleId],
    queryFn: async () => {
      try {
        return unwrap(await cApi.getQuiz(moduleId));
      } catch (err) {
        if (err?.response?.status === 404 || err?.status === 404) return null;
        throw err;
      }
    },
    enabled: Boolean(moduleId),
  });

export const useQuizAttempts = (moduleId) =>
  useQuery({
    queryKey: ['course', 'quiz', moduleId, 'attempts'],
    queryFn: async () => unwrap(await cApi.listQuizAttempts(moduleId)),
    enabled: Boolean(moduleId),
  });

/* ─── Platform mutations ────────────────────────────────────── */
export function useCreateCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body) => cApi.createCourse(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['courses'] }),
  });
}

export function useUpdateCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => cApi.updateCourse(id, body),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['courses'] });
      qc.invalidateQueries({ queryKey: ['course', 'edit', vars.id] });
    },
  });
}

export function usePublishCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => cApi.publishCourse(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['courses'] }),
  });
}

export function useArchiveCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => cApi.archiveCourse(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['courses'] }),
  });
}

export function useAddModule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ courseId, body }) => cApi.addModule(courseId, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['course'] }),
  });
}

export function useDeleteModule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => cApi.deleteModule(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['course'] }),
  });
}

export function useAddLesson() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ moduleId, body }) => cApi.addLesson(moduleId, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['course'] }),
  });
}

export function useDeleteLesson() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => cApi.deleteLesson(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['course'] }),
  });
}

export function useAddQuiz() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ moduleId, body }) => cApi.addQuiz(moduleId, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['course'] }),
  });
}

export function useUpdateQuiz() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ moduleId, body }) => cApi.updateQuiz(moduleId, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['course'] }),
  });
}

export function useSubmitQuiz() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ moduleId, body }) => unwrap(await cApi.submitQuiz(moduleId, body)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['course'] });
      qc.invalidateQueries({ queryKey: qk.enrollments() });
      qc.invalidateQueries({ queryKey: ['courses', 'certificates', 'me'] });
    },
  });
}

export function useEnrollCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => cApi.enrollCourse(id, body),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['course', vars.id] });
      qc.invalidateQueries({ queryKey: qk.enrollments() });
    },
  });
}

export function useCompleteLesson() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, lessonId }) => cApi.completeLesson(id, lessonId),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ['course', vars.id] });
      qc.invalidateQueries({ queryKey: qk.enrollments() });
      qc.invalidateQueries({ queryKey: ['courses', 'certificates', 'me'] });
    },
  });
}

export const useCourseAnalytics = (id) =>
  useQuery({
    queryKey: qk.courseAnalytics(id),
    queryFn: async () => unwrap(await cApi.getCourseAnalytics(id)),
    enabled: Boolean(id),
  });

export const useCourseRatings = (courseId) =>
  useQuery({
    queryKey: ['course', courseId, 'ratings'],
    queryFn: async () => unwrap(await cApi.listCourseRatings(courseId)),
    enabled: Boolean(courseId),
  });

export function useRateCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => cApi.rateCourse(id, body),
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: qk.course(vars.id) });
      qc.invalidateQueries({ queryKey: ['course', vars.id, 'ratings'] });
      qc.invalidateQueries({ queryKey: ['courses'] });
    },
  });
}

