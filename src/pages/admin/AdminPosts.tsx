import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Search, Eye, Trash2, FileText, BookOpen, Lightbulb, Check, X } from 'lucide-react';
import { useAuth } from '@/lib/auth';

interface PostData {
  id: string;
  title: string;
  category: 'research_paper' | 'blog' | 'material';
  created_at: string;
  author: string;
  status: string;
}

const categoryIcons = {
  research_paper: FileText,
  blog: BookOpen,
  material: Lightbulb,
};

export default function AdminPosts() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [posts, setPosts] = useState<PostData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const fetchPosts = async () => {
    setLoading(true);
    const { data } = await supabase.from('posts')
      .select('id, title, category, created_at, user_id, status')
      .order('created_at', { ascending: false });
    if (data) {
      const ids = [...new Set(data.map(p => p.user_id))];
      const { data: profs } = await supabase.from('profiles').select('user_id, name').in('user_id', ids);
      const map = new Map(profs?.map(pr => [pr.user_id, pr.name]) || []);
      setPosts(data.map(p => ({
        id: p.id, title: p.title, category: p.category,
        created_at: p.created_at, author: map.get(p.user_id) || 'Unknown',
        status: p.status,
      })));
    }
    setLoading(false);
  };

  useEffect(() => { fetchPosts(); }, []);

  const handleApprove = async (id: string) => {
    const { error } = await supabase.from('posts')
      .update({ status: 'approved', approved_by: user?.id, approved_at: new Date().toISOString() })
      .eq('id', id);
    if (error) toast.error('Failed to approve');
    else { toast.success('Post approved'); fetchPosts(); }
  };

  const handleReject = async (id: string) => {
    const { error } = await supabase.from('posts')
      .update({ status: 'rejected', approved_by: user?.id, approved_at: new Date().toISOString() })
      .eq('id', id);
    if (error) toast.error('Failed to reject');
    else { toast.success('Post rejected'); fetchPosts(); }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from('posts').delete().eq('id', id);
    if (error) toast.error('Failed to delete post');
    else { toast.success('Post deleted'); fetchPosts(); }
  };

  const filtered = posts.filter(p =>
    p.title.toLowerCase().includes(search.toLowerCase()) ||
    p.author.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AdminLayout title="Posts" description="Manage all published content">
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <CardTitle>All Posts</CardTitle>
              <CardDescription>{posts.length} published items</CardDescription>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search posts..." value={search}
                onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Author</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((post) => {
                    const Icon = categoryIcons[post.category];
                    return (
                      <TableRow key={post.id}>
                        <TableCell className="font-medium max-w-xs truncate">{post.title}</TableCell>
                        <TableCell className="text-muted-foreground">{post.author}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="gap-1">
                            <Icon className="h-3 w-3" />{post.category.replace('_', ' ')}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={
                            post.status === 'approved' ? 'default'
                            : post.status === 'pending' ? 'secondary'
                            : 'destructive'
                          }>
                            {post.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {format(new Date(post.created_at), 'MMM d, yyyy')}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            <Button variant="ghost" size="icon" onClick={() => navigate(`/post/${post.id}`)}>
                              <Eye className="h-4 w-4" />
                            </Button>
                            {post.status !== 'approved' && (
                              <Button variant="ghost" size="icon" className="text-success"
                                onClick={() => handleApprove(post.id)} title="Approve">
                                <Check className="h-4 w-4" />
                              </Button>
                            )}
                            {post.status !== 'rejected' && (
                              <Button variant="ghost" size="icon" className="text-warning"
                                onClick={() => handleReject(post.id)} title="Reject">
                                <X className="h-4 w-4" />
                              </Button>
                            )}
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="icon" className="text-destructive">
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete this post?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This permanently removes "{post.title}". This cannot be undone.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => handleDelete(post.id)} className="bg-destructive">
                                    Delete
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </AdminLayout>
  );
}
