// The link from a blog page into the specialist search. It carries the same "tab" (concern) and "search" (city) the home
// page uses, plus utm_ tags so analytics can show which article and which placement on the page brought the visitor.
export const leadParams = ({ concern = '', city = '', source = 'blog', placement = 'top' } = {}) => {
  const params = new URLSearchParams()
  if (concern) params.set('tab', concern)
  if (city) params.set('search', city)
  params.set('utm_source', 'blog')
  params.set('utm_medium', 'article')
  params.set('utm_campaign', String(source).slice(0, 80))
  params.set('utm_content', placement)
  return params.toString()
}
