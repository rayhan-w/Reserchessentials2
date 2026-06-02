import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { PostCard } from '@/components/posts/PostCard';
import { CategoryFilter } from '@/components/posts/CategoryFilter';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { Search, BookOpen, Users, FileStack } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

interface Post {
  id: string;
  title: string;
  content: string;
  category: 'research_paper' | 'blog' | 'material';
  tags: string[] | null;
  created_at: string;
  user_id: string;
  profiles: {
    name: string;
    avatar_url: string | null;
  };
}

export default function Index() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [stats, setStats] = useState({ posts: 0, authors: 0, papers: 0 });

  const categoryParam = searchParams.get('category');
  const activeCategory = categoryParam as 'research_paper' | 'blog' | 'material' | null;

  useEffect(() => {
    fetchPosts();
    fetchStats();
  }, [activeCategory, searchQuery]);

  const fetchPosts = async () => {
    setLoading(true);
    let query = supabase
      .from('posts')
      .select(`
        id,
        title,
        content,
        category,
        tags,
        created_at,
        user_id
      `)
      .eq('status', 'approved')
      .order('created_at', { ascending: false });

    if (activeCategory) {
      query = query.eq('category', activeCategory);
    }

    if (searchQuery) {
      query = query.or(`title.ilike.%${searchQuery}%,content.ilike.%${searchQuery}%`);
    }

    const { data, error } = await query;

    if (!error && data) {
      // Fetch profiles for posts
      const userIds = [...new Set(data.map(p => p.user_id))];
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('user_id, name, avatar_url')
        .in('user_id', userIds);
      
      const profilesMap = new Map(profilesData?.map(p => [p.user_id, p]) || []);
      
      const postsWithProfiles = data.map(post => ({
        ...post,
        profiles: profilesMap.get(post.user_id) || { name: 'Unknown', avatar_url: null }
      }));
      
      setPosts(postsWithProfiles as Post[]);
    }
    setLoading(false);
  };

  const fetchStats = async () => {
    const [postsCount, authorsCount, papersCount] = await Promise.all([
      supabase.from('posts').select('id', { count: 'exact', head: true }).eq('status', 'approved'),
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase.from('posts').select('id', { count: 'exact', head: true }).eq('category', 'research_paper').eq('status', 'approved'),
    ]);

    setStats({
      posts: postsCount.count || 0,
      authors: authorsCount.count || 0,
      papers: papersCount.count || 0,
    });
  };

  const handleCategoryChange = (category: string | null) => {
    if (category) {
      setSearchParams({ category });
    } else {
      setSearchParams({});
    }
  };

  return (
    <Layout>
      {/* Hero Section */}
      <section className="relative py-16 md:py-24 overflow-hidden" style={{ background: 'var(--gradient-hero)' }}>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,hsl(var(--primary)/0.08),transparent_50%)]" />
        <div className="container relative">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="font-display text-4xl md:text-5xl lg:text-6xl font-bold text-foreground mb-6 animate-fade-in">
              Research Hub
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground mb-8 animate-fade-in" style={{ animationDelay: '0.1s' }}>
              A collaborative space for sharing research papers, blogs, and educational materials. 
              Discover insights from our community of researchers.
            </p>
            
            {/* Stats */}
            <div className="flex justify-center gap-8 md:gap-12 mb-8 animate-fade-in" style={{ animationDelay: '0.2s' }}>
              <div className="text-center">
                <div className="flex items-center justify-center gap-2 text-primary mb-1">
                  <FileStack className="h-5 w-5" />
                  <span className="font-display text-2xl font-bold">{stats.posts}</span>
                </div>
                <span className="text-sm text-muted-foreground">Posts</span>
              </div>
              <div className="text-center">
                <div className="flex items-center justify-center gap-2 text-accent mb-1">
                  <Users className="h-5 w-5" />
                  <span className="font-display text-2xl font-bold">{stats.authors}</span>
                </div>
                <span className="text-sm text-muted-foreground">Authors</span>
              </div>
              <div className="text-center">
                <div className="flex items-center justify-center gap-2 text-warning mb-1">
                  <BookOpen className="h-5 w-5" />
                  <span className="font-display text-2xl font-bold">{stats.papers}</span>
                </div>
                <span className="text-sm text-muted-foreground">Papers</span>
              </div>
            </div>

            {/* Search */}
            <div className="relative max-w-md mx-auto animate-fade-in" style={{ animationDelay: '0.3s' }}>
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search posts..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 h-12 bg-card border-border shadow-elegant"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Posts Section */}
      <section className="py-12 md:py-16">
        <div className="container">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
            <h2 className="font-display text-2xl font-semibold text-foreground">
              {activeCategory 
                ? `${activeCategory === 'research_paper' ? 'Research Papers' : activeCategory === 'blog' ? 'Blogs' : 'Materials'}`
                : 'Latest Posts'}
            </h2>
            <CategoryFilter 
              activeCategory={activeCategory} 
              onCategoryChange={handleCategoryChange} 
            />
          </div>

          {loading ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="space-y-4 p-6 border border-border rounded-lg">
                  <Skeleton className="h-6 w-24" />
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-20 w-full" />
                  <div className="flex justify-between">
                    <Skeleton className="h-8 w-32" />
                    <Skeleton className="h-4 w-24" />
                  </div>
                </div>
              ))}
            </div>
          ) : posts.length === 0 ? (
            <div className="text-center py-16">
              <BookOpen className="h-16 w-16 text-muted-foreground/30 mx-auto mb-4" />
              <h3 className="font-display text-xl font-semibold text-foreground mb-2">No posts yet</h3>
              <p className="text-muted-foreground">
                {searchQuery 
                  ? 'No posts match your search. Try different keywords.'
                  : 'Be the first to share your research or insights!'}
              </p>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {posts.map((post) => (
                <PostCard
                  key={post.id}
                  id={post.id}
                  title={post.title}
                  content={post.content}
                  category={post.category}
                  author={post.profiles}
                  createdAt={post.created_at}
                  tags={post.tags || undefined}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </Layout>
  );
}
