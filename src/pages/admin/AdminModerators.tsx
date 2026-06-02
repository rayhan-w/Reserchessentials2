import { useEffect, useState } from 'react';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { UserCheck, Trash2, Plus } from 'lucide-react';

interface University { id: string; name: string; }
interface UserRow { user_id: string; name: string; avatar_url: string | null; }
interface ModRow {
  id: string;
  user_id: string;
  university_id: string;
  user_name: string;
  user_avatar: string | null;
  university_name: string;
}

export default function AdminModerators() {
  const [universities, setUniversities] = useState<University[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [moderators, setModerators] = useState<ModRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selUser, setSelUser] = useState('');
  const [selUni, setSelUni] = useState('');
  const [adding, setAdding] = useState(false);

  const fetchAll = async () => {
    setLoading(true);
    const [uRes, pRes, mRes] = await Promise.all([
      supabase.from('universities').select('id, name').order('name'),
      supabase.from('profiles').select('user_id, name, avatar_url').order('name'),
      supabase.from('moderators').select('id, user_id, university_id'),
    ]);
    setUniversities((uRes.data as University[]) || []);
    setUsers((pRes.data as UserRow[]) || []);
    const uniMap = new Map((uRes.data || []).map((u: University) => [u.id, u.name]));
    const userMap = new Map((pRes.data || []).map((p: UserRow) => [p.user_id, p]));
    setModerators(((mRes.data || []) as { id: string; user_id: string; university_id: string }[]).map(m => ({
      id: m.id,
      user_id: m.user_id,
      university_id: m.university_id,
      user_name: userMap.get(m.user_id)?.name || 'Unknown',
      user_avatar: userMap.get(m.user_id)?.avatar_url || null,
      university_name: uniMap.get(m.university_id) || 'Unknown',
    })));
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const handleAdd = async () => {
    if (!selUser || !selUni) return;
    setAdding(true);
    const { error } = await supabase.from('moderators').insert({
      user_id: selUser,
      university_id: selUni,
    });
    if (error) toast.error(error.message.includes('duplicate') ? 'Already a moderator there' : 'Failed to add');
    else { toast.success('Moderator added'); setSelUser(''); setSelUni(''); fetchAll(); }
    setAdding(false);
  };

  const handleRemove = async (id: string) => {
    const { error } = await supabase.from('moderators').delete().eq('id', id);
    if (error) toast.error('Failed to remove');
    else { toast.success('Moderator removed'); fetchAll(); }
  };

  const initials = (n: string) => n.split(' ').map(x => x[0]).join('').toUpperCase().slice(0, 2);

  return (
    <AdminLayout title="Moderators" description="Assign moderators per university">
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Assign Moderator</CardTitle>
            <CardDescription>
              {universities.length === 0
                ? 'Add a university first from the Universities page.'
                : 'Pick a user and the university they will moderate.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <Select value={selUser} onValueChange={setSelUser}>
                <SelectTrigger><SelectValue placeholder="Select user" /></SelectTrigger>
                <SelectContent>
                  {users.map(u => (
                    <SelectItem key={u.user_id} value={u.user_id}>{u.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={selUni} onValueChange={setSelUni} disabled={universities.length === 0}>
                <SelectTrigger><SelectValue placeholder="Select university" /></SelectTrigger>
                <SelectContent>
                  {universities.map(u => (
                    <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button onClick={handleAdd} disabled={adding || !selUser || !selUni}>
                <Plus className="h-4 w-4 mr-1" /> Assign
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Active Moderators</CardTitle>
            <CardDescription>{moderators.length} assignments</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-2">
                {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
              </div>
            ) : moderators.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <UserCheck className="h-10 w-10 mx-auto mb-2 opacity-30" />
                No moderators assigned yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Moderator</TableHead>
                      <TableHead>University</TableHead>
                      <TableHead className="w-20">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {moderators.map(m => (
                      <TableRow key={m.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar className="h-8 w-8">
                              <AvatarImage src={m.user_avatar || undefined} />
                              <AvatarFallback>{initials(m.user_name)}</AvatarFallback>
                            </Avatar>
                            <span className="font-medium">{m.user_name}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">{m.university_name}</Badge>
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="icon" className="text-destructive"
                            onClick={() => handleRemove(m.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
