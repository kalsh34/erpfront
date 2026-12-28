import { useCallback, useEffect, useState } from 'react';
import api from '../../../lib/api';
import { Button } from '../../../components/ui/Button';
import { useAuthStore } from '../../../stores/authStore';
import { AccountPage } from './AccountPage';
import { AccountsTab } from './AccountsTab';
import { errorText, indexCatalog, useL, type Account, type Catalog } from './model';
import { Notice, Spinner } from './parts';
import { WhoCanTab } from './WhoCanTab';

/** Loads the accounts and the access list once for both tabs, and opens one account as its own page. */
export function AccountManagement({ view, onPage }: { view: 'accounts' | 'who'; onPage: (open: boolean) => void }) {
  const L = useL();
  const fetchMe = useAuthStore((s) => s.fetchMe);
  const [cat, setCat] = useState<Catalog | null>(null), [accounts, setAccounts] = useState<Account[]>([]);
  const [open, setOpen] = useState<Account | 'new' | null>(null);
  const [message, setMessage] = useState(''), [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [c, u] = await Promise.all([api.get('/users/access-catalog'), api.get('/users', { params: { limit: 2000 } })]);
      setCat(indexCatalog(c.data.data)); setAccounts(u.data.data); setError('');
    } catch (e) { setError(errorText(e, L)); }
  }, [L]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { onPage(!!open); if (open) window.scrollTo(0, 0); }, [open, onPage]);

  const done = (text: string) => { setOpen(null); setMessage(text); void load(); window.scrollTo(0, 0); };
  if (error) return <div className="space-y-3"><Notice tone="bad">{error}</Notice><Button variant="outline" onClick={() => void load()}>{L('Try again', 'እንደገና ሞክር')}</Button></div>;
  if (!cat) return <Spinner text={L('Loading accounts…', 'መለያዎችን በመጫን ላይ…')} />;
  if (open) return <AccountPage key={open === 'new' ? 'new' : open._id} cat={cat} account={open === 'new' ? null : open} accounts={accounts} onBack={() => setOpen(null)} onSaved={done} />;
  const show = (account: Account) => { setMessage(''); setOpen(account); };
  return (
    <div className="space-y-4">
      {message && <Notice tone="good" onClose={() => setMessage('')}>{message}</Notice>}
      {view === 'accounts'
        ? <AccountsTab cat={cat} accounts={accounts} onOpen={show} onCreate={() => { setMessage(''); setOpen('new'); }} onDone={done} />
        : <WhoCanTab cat={cat} accounts={accounts} onOpen={show} onRule={(twoPersonRule) => { setCat({ ...cat, twoPersonRule }); void fetchMe(); }} />}
    </div>
  );
}
