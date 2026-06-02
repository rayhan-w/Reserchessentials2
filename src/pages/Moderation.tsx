import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Check, X, Eye, Inbox, ShieldCheck } from 'lucide-react';

interface PendingPost {
  id: string;
  title: string;
  content: string;
  category: string;
  created_at: string;
  user_id: string;
  university_id: string;
  status: string;
  author: string;
  university: string;
}

export default function Moderation() {
  const navigate = useNavigate();
  const { user, loading: authLoading, isModerator, moderatorUniversityIds } = useAuth();
  const [posts, setPosts] = useState<PendingPost[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate('/auth'); return; }
    if (!isModerator) { toast.error('Moderator access required'); navigate('/'); return; }
    fetchPending();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user, isModerator]);

  const fetchPending = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('posts')
      .select('id, title, content, category, created_at, user_id, university_id, status')
      .eq('status', 'pending')
      .in('university_id', moderatorUniversityIds)
      .order('created_at', { ascending: false });
    if (data) {
      const userIds = [...new Set(data.map(p => p.user_id))];
      const [profs, unis] = await Promise.all([
        supabase.from('profiles').select('user_id, name').in('user_id', userIds),
        supabase.from('universities').select('id, name').in('id', moderatorUniversityIds),
      ]);
      const pmap = new Map(profs.data?.map(p => [p.user_id, p.name]) || []);
      const umap = new Map(unis.data?.map(u => [u.id, u.name]) || []);
      setPosts(data.map(p => ({
        ...p,
        university_id: p.university_id || '',
        author: pmap.get(p.user_id) || 'Unknown',
        university: umap.get(p.university_id || '') || 'Unknown',
      })));
    }
    setLoading(false);
  };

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
    <Layout>
      <div className="container py-8 md:py-12 max-w-4xl">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
            <ShieldCheck className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold">Moderation Queue</h1>
            <p className="text-sm text-muted-foreground">
              Review submissions from your assigned universities
            </p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Awaiting Review</CardTitle>
            <CardDescription>{posts.length} pending posts</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}
              </div>
            ) : posts.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Inbox className="h-12 w-12 mx-auto mb-3 opacity-30" />
                <p>No pending posts in your universities.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {posts.map(p => (
                  <div key={p.id} className="border border-border rounded-lg p-4 space-y-3">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <Badge variant="outline">{p.category.replace('_', ' ')}</Badge>
                      <Badge variant="secondary">{p.university}</Badge>
                      <span className="text-xs text-muted-foreground">
                        by {p.author} · {format(new Date(p.created_at), 'MMM d, yyyy')}
                      </span>
                    </div>
                    <h3 className="font-medium text-foreground">{p.title}</h3>
                    <p className="text-sm text-muted-foreground line-clamp-3">{p.content}</p>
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
      </div>
    </Layout>
  );
}
