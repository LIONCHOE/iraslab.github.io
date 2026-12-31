'use strict';

// Account roles are evaluated by the database on every request. The sandbox
// never loads the badminton config or creates a Supabase session.
const resourceDemo = ['localhost', '127.0.0.1', 'lionchoe.github.io'].includes(location.hostname);
const categories = ['All', 'Lab Guide', 'Research', 'Software', 'Templates'];
const extensions = ['pdf', 'pptx', 'docx', 'zip'];
const maxFile = 25 * 1024 * 1024;
const maxKit = 64 * 1024 * 1024;
const checked = async (request) => {
  const { data, error } = await request;
  if (error) throw error;
  return data;
};
function script(src) {
  return new Promise((resolve, reject) => {
    const tag = document.createElement('script');
    tag.src = src;
    tag.onload = resolve;
    tag.onerror = reject;
    document.head.append(tag);
  });
}
async function resourceBackend() {
  if (resourceDemo) {
    await script('./demo.js');
    return demoLibrary();
  }
  if (location.origin !== 'https://iras.postech.ac.kr') throw Error('secure');
  await script('../badminton/vendor/supabase-2.119.2.js');
  await script('../badminton/live-config.js');
  const { url, key } = window.IRASLeagueConfig;
  const reset = /(?:#|&)type=(invite|recovery)(?:&|$)/.test(location.hash);
  const client = window.supabase.createClient(url, key);
  const bucket = client.storage.from('iras-resources');
  const files = () => client.from('lab_resources');
  const rpc = (name, args) => checked(client.rpc(name, args));
  const current = (query, f) => query.eq('id', f.id).eq('revision', f.revision);
  async function cleanup(path) {
    try {
      await checked(bucket.remove([path]));
    } catch {
      // A failed cleanup leaves a private unlisted object. Never retry an edit.
      return false;
    }
    return true;
  }
  return {
    reset,
    async read() {
      const { session } = await checked(client.auth.getSession());
      const role = session && !session.user.is_anonymous ? await rpc('resource_role') : null;
      const affiliation = role ? await rpc('resource_affiliation') : null;
      const badminton = !!role && !!(await rpc('league_organizer_profile').catch(() => null));
      const rows = await checked(files().select('*').order('updated_at', { ascending: false }));
      return { role, affiliation, badminton, signedIn: !!session && !session.user.is_anonymous, rows };
    },
    observe(fn) {
      client.auth.onAuthStateChange((event) => {
        if (event === 'SIGNED_OUT') setTimeout(fn, 0);
      });
    },
    async login(identifier, password) {
      if (identifier.includes('@')) {
        await checked(client.auth.signInWithPassword({ email: identifier, password }));
      } else {
        const session = await checked(
          client.functions.invoke('organizer-login', { body: { alias: identifier, password } }),
        );
        await checked(client.auth.setSession(session));
      }
    },
    logout: () => checked(client.auth.signOut({ scope: 'local' })),
    recover: (email) =>
      checked(client.auth.resetPasswordForEmail(email, { redirectTo: new URL('./', location.href).href })),
    password: (password) => checked(client.auth.updateUser({ password })),
    download: (file) => checked(bucket.download(file.object_name)),
    async save(old, fields, file) {
      const values = { ...fields };
      if (file) {
        values.object_name = crypto.randomUUID() + '.' + file.name.split('.').pop().toLowerCase();
        values.bytes = file.size;
        await checked(
          bucket.upload(values.object_name, file, {
            upsert: false,
            cacheControl: '0',
            contentType: 'application/octet-stream',
          }),
        );
      }
      try {
        const query = old ? current(files().update(values), old) : files().insert(values);
        await checked(query.select('id').single());
      } catch (e) {
        // Only clean up after an explicit rejection, never after a lost response.
        if (file && e.code && e.code !== 'PGRST000') await cleanup(values.object_name);
        throw e;
      }
      return !old || !file || cleanup(old.object_name);
    },
    async remove(f) {
      await checked(current(files().delete(), f).select('id').single());
      return cleanup(f.object_name);
    },
    accounts: (role) => rpc(role === 'owner' ? 'resource_account_permissions' : 'resource_member_list'),
    updatePermissions: (a, level, affiliation, badminton) =>
      rpc('resource_update_permissions', {
        target_uid: a.uid, address: a.email, new_role: level, target_affiliation: affiliation,
        allow_badminton: badminton, previous_badminton: !!a.badminton,
      }),
    invite: (email, affiliation) =>
      checked(client.functions.invoke('resource-invite', { body: { email, affiliation } })),
    setAccount: (address, role, enabled, affiliation) =>
      rpc('resource_assign_member', { address, new_role: role, enabled, target_affiliation: affiliation ?? null }),
  };
}

// Store entries without compression. Bound total memory in the caller and
// prefix file names so duplicate titles never overwrite another ZIP entry.
async function archive(entries) {
  const local = [],
    directory = [];
  let offset = 0,
    length = 0;
  function header(size) {
    const bytes = new Uint8Array(size);
    const view = new DataView(bytes.buffer);
    return { bytes, word: (i, n) => view.setUint16(i, n, true), dword: (i, n) => view.setUint32(i, n, true) };
  }
  const table = Uint32Array.from({ length: 256 }, (_, n) => {
    for (let i = 0; i < 8; i++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0);
    return n;
  });
  for (const [i, { name, blob }] of entries.entries()) {
    const title = new TextEncoder().encode(i + 1 + '-' + name);
    let crc = -1;
    for (const byte of new Uint8Array(await blob.arrayBuffer()))
      crc = (crc >>> 8) ^ table[(crc ^ byte) & 255];
    const h = header(30),
      c = header(46);
    h.dword(0, 0x04034b50);
    h.word(4, 20);
    h.word(6, 0x800);
    h.word(12, 33);
    h.dword(14, ~crc);
    h.dword(18, blob.size);
    h.dword(22, blob.size);
    h.word(26, title.length);
    c.dword(0, 0x02014b50);
    c.word(4, 20);
    c.bytes.set(h.bytes.subarray(4), 6);
    c.dword(42, offset);
    local.push(h.bytes, title, blob);
    directory.push(c.bytes, title);
    offset += 30 + title.length + blob.size;
    length += 46 + title.length;
  }
  const end = header(22);
  end.dword(0, 0x06054b50);
  end.word(8, entries.length);
  end.word(10, entries.length);
  end.dword(12, length);
  end.dword(16, offset);
  return new Blob([...local, ...directory, end.bytes], { type: 'application/zip' });
}
