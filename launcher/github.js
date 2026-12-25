import { LABEL, SLUG_RE } from './prompts.js';

const API = 'https://api.github.com';
const AGENT = 'copilot-swe-agent[bot]';
const WORKFLOW_ROLLBACK = 'rollback.yml';

export class GitHubError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'GitHubError';
    this.status = status;
  }
}

const EXPLAIN = {
  401: 'The token is not valid or has expired. Create a new token in Settings.',
  403: 'The token is missing a permission, or GitHub limits the requests. See the token how-to guide.',
  404: 'GitHub did not find the repository, the workflow, or the token has no access. Check owner, repository and token.',
};

export function pullStatus(pull) {
  if (pull.merged_at) return 'merged';
  if (pull.state === 'closed') return 'closed';
  return pull.draft ? 'working' : 'checking';
}

export function createClient({ owner, repo, token, branch = 'main', fetchImpl = (...args) => globalThis.fetch(...args) }) {
  const base = `${API}/repos/${owner}/${repo}`;

  async function call(method, path, body) {
    const response = await fetchImpl(`${base}${path}`, {
      method,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) {
      let detail = '';
      try {
        detail = (await response.json()).message ?? '';
      } catch { /* the error body is optional */ }
      throw new GitHubError(response.status, EXPLAIN[response.status] ?? `GitHub rejected the request (${response.status}). ${detail}`.trim());
    }
    return response.status === 204 ? null : response.json();
  }

  return {
    async createRequest({ title, body, customInstructions }) {
      const issue = await call('POST', '/issues', {
        title,
        body,
        labels: [LABEL],
        assignees: [AGENT],
        agent_assignment: {
          target_repo: `${owner}/${repo}`,
          base_branch: branch,
          custom_instructions: customInstructions,
          custom_agent: '',
          model: '',
        },
      });
      return {
        number: issue.number,
        url: issue.html_url,
        agentAssigned: (issue.assignees ?? []).some((user) => /copilot/i.test(user.login)),
      };
    },

    async listRequests() {
      const issues = await call('GET', `/issues?labels=${LABEL}&state=all&per_page=10`);
      return issues
        .filter((issue) => !issue.pull_request)
        .map((issue) => ({ number: issue.number, title: issue.title, state: issue.state, url: issue.html_url }));
    },

    async listPulls() {
      const pulls = await call('GET', '/pulls?state=all&sort=created&direction=desc&per_page=15');
      return pulls
        .filter((pull) => pull.head.ref.startsWith('copilot/'))
        .map((pull) => ({ number: pull.number, title: pull.title, status: pullStatus(pull), url: pull.html_url }));
    },

    async listVersions(slug) {
      if (!SLUG_RE.test(slug)) throw new Error('Unknown app name.');
      const refs = await call('GET', `/git/matching-refs/tags/app/${slug}/v`);
      return refs
        .map((entry) => entry.ref.replace('refs/tags/', ''))
        .map((tag) => ({ tag, version: Number(tag.split('/v').pop()) }))
        .filter((entry) => Number.isInteger(entry.version))
        .sort((a, b) => b.version - a.version);
    },

    rollback(slug, tag) {
      return call('POST', `/actions/workflows/${WORKFLOW_ROLLBACK}/dispatches`, {
        ref: branch,
        inputs: { app: slug, tag },
      });
    },
  };
}
