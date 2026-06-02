import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Check, X, Eye, Inbox } from 'lucide-react';

interface PendingPost {
  id: string;
  title: string;
  content: string;
  category: string;
  created_at: string;
  user_id: string;
  university_id: string | null;
  status: string;
  author: string;
  university: string | null;
}

export default function AdminPending() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [posts, setPosts] = useState<PendingPost[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPending = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('posts')
      .select('id, title, content, category, created_at, user_id, university_id, status')
      .eq('status', 'pending')
      .order('created_at', { ascending: false });
    if (data) {
      const userIds = [...new Set(data.map(p => p.user_id))];
      const uniIds = [...new Set(data.map(p => p.university_id).filter(Boolean) as string[])];
      const [profsRes, unisRes] = await Promise.all([
        supabase.from('profiles').select('user_id, name').in('user_id', userIds),
        uniIds.length ? supabase.from('universities').select('id, name').in('id', uniIds) : Promise.resolve({ data: [] }),
      ]);
      const pmap = new Map(profsRes.data?.map(p => [p.user_id, p.name]) || []);
      const umap = new Map((unisRes.data as { id: string; name: string }[] | null)?.map(u => [u.id, u.name]) || []);
      setPosts(data.map(p => ({
        ...p,
        author: pmap.get(p.user_id) || 'Unknown',
        university: p.university_id ? (umap.get(p.university_id) || null) : null,
      })));
    }
    setLoading(false);
  };

  useEffect(() => { fetchPending(); }, []);

  const handleApprove = async (id: string) => {
    const { error } = await supabase
      .from('posts')
      .update({ status: 'approved', approved_by: user?.id, approved_at: new Date().toISOString() })
      .eq('id', id);
    if (error) toast.error('Failed to approve');
    else { toast.success('Post approved & published'); fetchPending(); }
  };

  const handleReject = async (id: string) => {
    const { error } = await supabase
      .from('posts')
      .update({ status: 'rejected', approved_by: user?.id, approved_at: new Date().toISOString() })
      .eq('id', id);
    if (error) toast.error('Failed to reject');
    else { toast.success('Post rejected'); fetchPending(); }
  };

  return (
    <AdminLayout title="Pending Approval" description="Review and approve new posts before they go live">
      <Card>
        <CardHeader>
          <CardTitle>Awaiting Review</CardTitle>
          <CardDescription>{posts.length} pending submissions</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}
            </div>
          ) : posts.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Inbox className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>No pending posts. All caught up!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {posts.map(p => (
                <div key={p.id} className="border border-border rounded-lg p-4 space-y-3">
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <Badge variant="outline">{p.category.replace('_', ' ')}</Badge>
                        {p.university && <Badge variant="secondary">{p.university}</Badge>}
                        <span className="text-xs text-muted-foreground">
                          by {p.author} · {format(new Date(p.created_at), 'MMM d, yyyy')}
                        </span>
                      </div>
                      <h3 className="font-medium text-foreground truncate">{p.title}</h3>
                      <p className="text-sm text-muted-foreground line-clamp-2 mt-1">{p.content}</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => navigate(`/post/${p.id}`)}>
                      <Eye className="h-4 w-4 mr-1" /> Preview
                    </Button>
                    <Button size="sm" onClick={() => handleApprove(p.id)}>
                      <Check className="h-4 w-4 mr-1" /> Approve
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => handleReject(p.id)}>
                      <X className="h-4 w-4 mr-1" /> Reject
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </AdminLayout>
  );
}
