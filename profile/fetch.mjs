// Reads public data from the GitHub GraphQL API and saves it to profile/data/github.json.
// Without GITHUB_TOKEN it prints a message and exits cleanly (render.mjs then uses labelled sample data).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(fs.readFileSync(path.join(root, 'profile/config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('Chưa có GITHUB_TOKEN nên bỏ qua bước lấy dữ liệu. render.mjs sẽ dùng dữ liệu mẫu có gắn nhãn.');
  process.exit(0);
}

async function gql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-cards' },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data;
}

const BASE = `
query($login:String!, $after:String){
  user(login:$login){
    name login createdAt
    followers{ totalCount }
    pullRequests{ totalCount }
    issues{ totalCount }
    repositories(ownerAffiliations:OWNER, isFork:false, first:100, after:$after, orderBy:{field:STARGAZERS, direction:DESC}){
      totalCount
      pageInfo{ hasNextPage endCursor }
      nodes{
        stargazerCount
        languages(first:10, orderBy:{field:SIZE, direction:DESC}){ edges{ size node{ name color } } }
      }
    }
  }
}`;

const YEAR = `
query($login:String!, $from:DateTime!, $to:DateTime!){
  user(login:$login){
    contributionsCollection(from:$from, to:$to){
      totalCommitContributions
      contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount } } }
    }
  }
}`;

try {
  let user, after = null, repos = [];
  do {
    const data = await gql(BASE, { login: config.username, after });
    user = data.user;
    repos = repos.concat(user.repositories.nodes);
    after = user.repositories.pageInfo.hasNextPage ? user.repositories.pageInfo.endCursor : null;
  } while (after);

  const langs = new Map();
  let stars = 0;
  for (const r of repos) {
    stars += r.stargazerCount;
    for (const e of r.languages.edges) {
      const cur = langs.get(e.node.name) || { name: e.node.name, color: e.node.color, size: 0 };
      cur.size += e.size;
      langs.set(e.node.name, cur);
    }
  }

  const startYear = new Date(user.createdAt).getUTCFullYear();
  const now = new Date();
  const days = new Map();
  let commits = 0;
  for (let y = startYear; y <= now.getUTCFullYear(); y++) {
    const from = new Date(Date.UTC(y, 0, 1)).toISOString();
    const to = (y === now.getUTCFullYear() ? now : new Date(Date.UTC(y, 11, 31, 23, 59, 59))).toISOString();
    const { user: u } = await gql(YEAR, { login: config.username, from, to });
    const c = u.contributionsCollection;
    commits += c.totalCommitContributions;
    for (const w of c.contributionCalendar.weeks)
      for (const d of w.contributionDays) days.set(d.date, d.contributionCount);
  }

  const sorted = [...days.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const out = {
    fetchedAt: now.toISOString(),
    login: user.login,
    name: user.name,
    createdAt: user.createdAt,
    followers: user.followers.totalCount,
    stats: {
      commits,
      prs: user.pullRequests.totalCount,
      issues: user.issues.totalCount,
      stars,
      repos: user.repositories.totalCount,
    },
    total: sorted.reduce((s, [, n]) => s + n, 0),
    days: sorted,
    languages: [...langs.values()].sort((a, b) => b.size - a.size),
  };

  fs.mkdirSync(path.join(root, 'profile/data'), { recursive: true });
  fs.writeFileSync(path.join(root, 'profile/data/github.json'), JSON.stringify(out));
  console.log(`Đã lưu profile/data/github.json (${sorted.length} ngày, ${out.languages.length} ngôn ngữ).`);
} catch (err) {
  console.error('Lấy dữ liệu thất bại:', err.message);
  console.error('Giữ dữ liệu cũ nếu có; nếu không render.mjs sẽ dùng dữ liệu mẫu.');
}
