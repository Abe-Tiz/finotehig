import { api } from '../client';

/* ─── Course Reads (Uses api client to attach JWT) ─────────── */
export const listCourses = (params) => api.get('/courses', { params });
// Anonymous course catalog endpoints live under the public API blueprint.
export const listPublicCourses = (params) => api.get('/public/courses', { params });
export const getPublicCourse = (id) => api.get(`/public/courses/${id}`);
export const verifyPublicCertificate = (code) => api.get(`/public/courses/verify/${encodeURIComponent(code)}`);
export const listMyAuthoredCourses = (params) => api.get('/courses', { params: { ...params, mine: 'true' } });
export const getCourse = (id) => api.get(`/courses/${id}`);
export const getCourseForEdit = (id) => api.get(`/courses/${id}`);
export const verifyCertificate = (code) => api.get(`/courses/certificates/verify/${code}`);

/* ─── Platform mutations ─────────────────────────────────────── */
export const createCourse        = (body)          => api.post('/courses', body);
export const updateCourse        = (id, body)      => api.patch(`/courses/${id}`, body);
export const publishCourse       = (id)            => api.post(`/courses/${id}/publish`);
export const archiveCourse       = (id)            => api.post(`/courses/${id}/archive`);
export const addModule           = (courseId, body)=> api.post(`/courses/${courseId}/modules`, body);
export const editModule          = (id, body)      => api.patch(`/courses/modules/${id}`, body);
export const deleteModule        = (id)            => api.delete(`/courses/modules/${id}`);
export const addLesson           = (moduleId, body)=> api.post(`/courses/modules/${moduleId}/lessons`, body);
export const editLesson          = (id, body)      => api.patch(`/courses/lessons/${id}`, body);
export const deleteLesson        = (id)            => api.delete(`/courses/lessons/${id}`);
export const addQuiz             = (moduleId, body)=> api.post(`/courses/modules/${moduleId}/quiz`, body);
export const updateQuiz          = (moduleId, body)=> api.patch(`/courses/modules/${moduleId}/quiz`, body);
export const getQuiz             = (moduleId)      => api.get(`/courses/modules/${moduleId}/quiz`);
export const submitQuiz          = (moduleId, body)=> api.post(`/courses/modules/${moduleId}/quiz/submit`, body);
export const listQuizAttempts    = (moduleId)      => api.get(`/courses/modules/${moduleId}/quiz/attempts`);
export const enrollCourse        = (id, body)      => api.post(`/courses/${id}/enroll`, body || {});
export const dropCourse          = (id)            => api.post(`/courses/${id}/drop`);
export const completeLesson      = (id, lessonId)  => api.post(`/courses/${id}/lessons/${lessonId}/complete`);
export const listMyEnrollments   = ()              => api.get('/courses/enrollments/me');
export const listMyCertificates  = ()              => api.get('/courses/certificates/me');
export const getCourseAnalytics  = (id)            => api.get(`/courses/${id}/analytics`);
export const rateCourse          = (id, body)      => api.post(`/courses/${id}/ratings`, body);
export const listCourseRatings   = (id)            => api.get(`/courses/${id}/ratings`);
