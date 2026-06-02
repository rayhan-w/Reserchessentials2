import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AdminLayout } from '@/components/admin/AdminLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { format, formatDistanceToNow } from 'date-fns';
import {
  Users, FileText, BookOpen, Lightbulb, TrendingUp, ArrowRight,
} from 'lucide-react';
import {
  ChartContainer, ChartTooltip, ChartTooltipContent,
} from '@/components/ui/chart';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis, Cell } from 'recharts';

interface RecentPost {
  id: string;
  title: string;
  category: 'research_paper' | 'blog' | 'material';
  created_at: string;
  author: string;
}
interface RecentUser {
  id: string;
  name: string;
  email: string;
  avatar_url: string | null;
  created_at: string;
}

export default function AdminOverview() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalUsers: 0, totalPosts: 0, researchPapers: 0, blogs: 0, materials: 0,
  });
  const [recentPosts, setRecentPosts] = useState<RecentPost[]>([]);
  const [recentUsers, setRecentUsers] = useState<RecentUser[]>([]);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const [u, p, papers, blogs, materials, lastPosts, lastUsers] = await Promise.all([
        supabase.from('profiles').select('id', { count: 'exact', head: true }),
        supabase.from('posts').select('id', { count: 'exact', head: true }),
        supabase.from('posts').select('id', { count: 'exact', head: true }).eq('category', 'research_paper'),
        supabase.from('posts').select('id', { count: 'exact', head: true }).eq('category', 'blog'),
        supabase.from('posts').select('id', { count: 'exact', head: true }).eq('category', 'material'),
        supabase.from('posts').select('id, title, category, created_at, user_id').order('created_at', { ascending: false }).limit(5),
        supabase.from('profiles').select('id, user_id, name, avatar_url, created_at').order('created_at', { ascending: false }).limit(5),
      ]);

      setStats({
        totalUsers: u.count || 0,
        totalPosts: p.count || 0,
        researchPapers: papers.count || 0,
        blogs: blogs.count || 0,
        materials: materials.count || 0,
      });

      if (lastPosts.data) {
        const ids = [...new Set(lastPosts.data.map(x => x.user_id))];
        const { data: profs } = await supabase.from('profiles').select('user_id, name').in('user_id', ids);
        const map = new Map(profs?.map(pr => [pr.user_id, pr.name]) || []);
        setRecentPosts(
          lastPosts.data.map(x => ({
            id: x.id, title: x.title, category: x.category,
            created_at: x.created_at, author: map.get(x.user_id) || 'Unknown',
          }))
        );
      }
      if (lastUsers.data) {
        const ids = lastUsers.data.map((x: { user_id: string }) => x.user_id);
        const { data: contacts } = await supabase.from('profile_contacts').select('user_id, email').in('user_id', ids);
        const emailMap = new Map(contacts?.map(c => [c.user_id, c.email]) || []);
        setRecentUsers(lastUsers.data.map((x: { id: string; name: string; avatar_url: string | null; created_at: string; user_id: string }) => ({
          id: x.id, name: x.name, avatar_url: x.avatar_url, created_at: x.created_at,
          email: emailMap.get(x.user_id) || '',
        })));
      }
      setLoading(false);
    })();
  }, []);

  const chartData = [
    { name: 'Papers', value: stats.researchPapers, fill: 'hsl(var(--info))' },
    { name: 'Blogs', value: stats.blogs, fill: 'hsl(var(--success))' },
    { name: 'Materials', value: stats.materials, fill: 'hsl(var(--warning))' },
  ];

  const statCards = [
    { label: 'Total Users', value: stats.totalUsers, icon: Users, color: 'bg-primary/10 text-primary' },
    { label: 'Total Posts', value: stats.totalPosts, icon: FileText, color: 'bg-accent/10 text-accent' },
    { label: 'Research Papers', value: stats.researchPapers, icon: FileText, color: 'bg-info/10 text-info' },
    { label: 'Blogs', value: stats.blogs, icon: BookOpen, color: 'bg-success/10 text-success' },
    { label: 'Materials', value: stats.materials, icon: Lightbulb, color: 'bg-warning/10 text-warning' },
  ];

  const categoryLabel: Record<string, string> = {
    research_paper: 'Paper', blog: 'Blog', material: 'Material',
  };

  return (
    <AdminLayout title="Dashboard Overview" description="At-a-glance platform metrics">
      <div className="space-y-6">
        {/* Stat cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {statCards.map((s) => (
            <Card key={s.label}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className={`p-2 rounded-lg ${s.color}`}>
                    <s.icon className="h-5 w-5" />
                  </div>
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                </div>
                <p className="mt-3 text-2xl font-bold">
                  {loading ? <Skeleton className="h-7 w-12" /> : s.value}
                </p>
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Chart + Recent users */}
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Content Distribution</CardTitle>
              <CardDescription>Posts by category</CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer
                config={{
                  value: { label: 'Posts' },
                }}
                className="h-[260px] w-full"
              >
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="name" className="text-xs" />
                  <YAxis allowDecimals={false} className="text-xs" />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                    {chartData.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Recent Users</CardTitle>
                <CardDescription>Latest sign-ups</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => navigate('/admin/users')}>
                View all <ArrowRight className="h-3 w-3 ml-1" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {loading ? (
                [...Array(4)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)
              ) : recentUsers.length === 0 ? (
                <p className="text-sm text-muted-foreground">No users yet.</p>
              ) : (
                recentUsers.map((u) => {
                  const initials = u.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
                  return (
                    <div key={u.id} className="flex items-center gap-3">
                      <Avatar className="h-9 w-9">
                        <AvatarImage src={u.avatar_url || undefined} />
                        <AvatarFallback>{initials}</AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{u.name}</p>
                        <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                      </div>
                      <span className="text-xs text-muted-foreground shrink-0">
                        {formatDistanceToNow(new Date(u.created_at), { addSuffix: true })}
                      </span>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>

        {/* Recent posts */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Recent Posts</CardTitle>
              <CardDescription>Latest published content</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/admin/posts')}>
              Manage all <ArrowRight className="h-3 w-3 ml-1" />
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {loading ? (
                [...Array(4)].map((_, i) => <Skeleton key={i} className="h-14 w-full" />)
              ) : recentPosts.length === 0 ? (
                <p className="text-sm text-muted-foreground">No posts yet.</p>
              ) : (
                recentPosts.map((post) => (
                  <button
                    key={post.id}
                    onClick={() => navigate(`/post/${post.id}`)}
                    className="w-full flex items-center justify-between gap-4 p-3 rounded-lg hover:bg-muted/50 transition-colors text-left"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{post.title}</p>
                      <p className="text-xs text-muted-foreground">
                        by {post.author} · {format(new Date(post.created_at), 'MMM d, yyyy')}
                      </p>
                    </div>
                    <Badge variant="outline">{categoryLabel[post.category]}</Badge>
                  </button>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
