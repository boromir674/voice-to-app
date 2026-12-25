export const tagFor = (slug, version) => `app/${slug}/v${version}`;

export function latestVersion(tags, slug) {
  const pattern = new RegExp(`^app/${slug}/v(\\d+)$`);
  return tags.reduce((max, tag) => {
    const match = pattern.exec(tag);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
}

// Decides which apps need a new version tag.
// An app needs a tag when its folder content differs from its latest tagged content.
// `git` provides: listTags(slug), treeOf(rev, slug), headTreeOf(slug).
export function planTags(slugs, git) {
  const plan = [];
  for (const slug of slugs) {
    const tags = git.listTags(slug);
    const latest = latestVersion(tags, slug);
    const unchanged = latest > 0 && git.treeOf(tagFor(slug, latest), slug) === git.headTreeOf(slug);
    if (!unchanged) plan.push(tagFor(slug, latest + 1));
  }
  return plan;
}
