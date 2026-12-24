import { apiGet, apiPost, apiPatch, apiPut } from './apiClient'

const admin = { useAdminToken: true }

export const fetchBlogOverview = async () => (await apiGet('/admin/blog/overview', admin)).data
export const fetchBlogPosts = async ({ status = '', q = '', page = 1 } = {}) =>
  (await apiGet(`/admin/blog/posts?page=${page}&status=${encodeURIComponent(status)}&q=${encodeURIComponent(q)}`, admin)).data
export const fetchBlogPost = async (id) => (await apiGet(`/admin/blog/posts/${id}`, admin)).data
export const saveBlogPost = async (id, patch) => (await apiPatch(`/admin/blog/posts/${id}`, patch, admin)).data
export const approveBlogPost = async (id, publishAt) => (await apiPost(`/admin/blog/posts/${id}/approve`, publishAt ? { publishAt } : {}, admin)).data
export const unpublishBlogPost = async (id) => (await apiPost(`/admin/blog/posts/${id}/unpublish`, {}, admin)).data
export const archiveBlogPost = async (id) => (await apiPost(`/admin/blog/posts/${id}/archive`, {}, admin)).data
export const verifyBlogClaim = async (postId, claimId, sourceUrl) => (await apiPost(`/admin/blog/posts/${postId}/claims/${claimId}/verify`, { sourceUrl }, admin)).data
export const fetchBlogRevision = async (postId, revisionId) => (await apiGet(`/admin/blog/posts/${postId}/revisions/${revisionId}`, admin)).data
export const restoreBlogRevision = async (postId, revisionId) => (await apiPost(`/admin/blog/posts/${postId}/revisions/${revisionId}/restore`, {}, admin)).data
export const uploadBlogImage = async (dataUrl, purpose = 'hero') => (await apiPost('/admin/blog/images', { data: dataUrl, purpose }, admin)).data
export const fetchBlogSettings = async () => (await apiGet('/admin/blog/settings', admin)).data
export const saveBlogSettings = async (settings) => (await apiPut('/admin/blog/settings', settings, admin)).data
export const fetchBlogRuns = async (page = 1) => (await apiGet(`/admin/blog/runs?page=${page}`, admin)).data
export const fetchBlogRun = async (id) => (await apiGet(`/admin/blog/runs/${id}`, admin)).data
export const fetchBlogTopics = async () => (await apiGet('/admin/blog/topics', admin)).data

/** Where a stored blog image can be read (the API serves it with a long cache) */
export const blogImageUrl = (key) => (key ? `${process.env.NEXT_PUBLIC_BASE_ENDPOINT || ''}/blog/image/${key.replace(/^blog\//, '')}` : '')
