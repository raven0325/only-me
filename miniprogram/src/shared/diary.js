const standardMoods = [
  { name: '平静', icon: '♧', color: '#68836f' },
  { name: '开心', icon: '☀', color: '#976d37' },
  { name: '难过', icon: '♢', color: '#61748b' },
  { name: '期待', icon: '✦', color: '#8f6679' },
  { name: '疲惫', icon: '☾', color: '#75695c' },
  { name: '焦虑', icon: 'ϟ', color: '#79627e' }
]
const tagDefaults = ['生活', '亲子', '旅行', '美食', '工作', '独处', '成长', '随想']

function splitTags(value) {
  return [...new Set(String(value || '').split(/[\s#，,、]+/).filter(Boolean))]
}

function moodCatalog(entries) {
  const moods = new Map(standardMoods.map(mood => [mood.name, mood]))
  for (const entry of entries) {
    if (entry.mood && !moods.has(entry.mood)) {
      moods.set(entry.mood, { name: entry.mood, icon: entry.moodIcon || '✧', color: entry.moodColor || '#75695c' })
    }
  }
  return [...moods.values()]
}

function rankedEntries(entries) {
  return [...entries].sort((a, b) => Number(Boolean(b.pin)) - Number(Boolean(a.pin)) ||
    b.date.localeCompare(a.date) || b.id - a.id)
}

function tagCounts(entries) {
  const counts = new Map()
  for (const entry of entries) {
    for (const tag of new Set(entry.tags || [])) counts.set(tag, (counts.get(tag) || 0) + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1])
}

function suggestedTags(entries) {
  return [...new Set([...tagCounts(entries).map(([tag]) => tag), ...tagDefaults])].slice(0, 12)
}

let pendingTag
function openTagSearch(event) {
  pendingTag = event.currentTarget.dataset.tag
  wx.switchTab({ url: '/pages/search/index' })
}

function takeTagSearch() {
  const tag = pendingTag
  pendingTag = undefined
  return tag
}

function openPoster(event) {
  const { id } = event.currentTarget.dataset
  if (Number.isSafeInteger(id)) wx.navigateTo({ url: '/pages/poster/index?id=' + id })
}

module.exports = { openPoster, standardMoods, splitTags, moodCatalog, rankedEntries, tagCounts, suggestedTags, openTagSearch, takeTagSearch }
