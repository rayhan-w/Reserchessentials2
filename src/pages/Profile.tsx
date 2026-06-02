import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { PostCard } from '@/components/posts/PostCard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Camera, Loader2, PenSquare, BookOpen, Save, ShieldCheck } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

interface Post {
  id: string;
  title: string;
  content: string;
  category: 'research_paper' | 'blog' | 'material';
  tags: string[] | null;
  created_at: string;
  profiles: {
    name: string;
    avatar_url: string | null;
  };
}

export default function Profile() {
  const { user, profile, isModerator, refreshProfile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [posts, setPosts] = useState<Post[]>([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [uploading, setUploading] = useState(false);
  
  const [formData, setFormData] = useState({
    name: '',
    bio: '',
  });

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (profile) {
      setFormData({
        name: profile.name || '',
        bio: profile.bio || '',
      });
    }
  }, [profile]);

  useEffect(() => {
    if (user) {
      fetchUserPosts();
    }
  }, [user]);

  const fetchUserPosts = async () => {
    if (!user) return;
    
    setPostsLoading(true);
    const { data, error } = await supabase
      .from('posts')
      .select('id, title, content, category, tags, created_at, user_id')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (!error && data && profile) {
      const postsWithProfiles = data.map(post => ({
        ...post,
        profiles: { name: profile.name, avatar_url: profile.avatar_url }
      }));
      setPosts(postsWithProfiles as Post[]);
    }
    setPostsLoading(false);
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setUpdating(true);
    const { error } = await supabase
      .from('profiles')
      .update({
        name: formData.name,
        bio: formData.bio,
      })
      .eq('user_id', user.id);

    if (error) {
      toast.error('Failed to update profile');
    } else {
      toast.success('Profile updated successfully');
      await refreshProfile();
    }
    setUpdating(false);
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image file');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast.error('Image must be less than 2MB');
      return;
    }

    setUploading(true);
    const fileExt = file.name.split('.').pop();
    const filePath = `${user.id}/${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(filePath, file);

    if (uploadError) {
      toast.error('Failed to upload image');
      setUploading(false);
      return;
    }

    const { data: { publicUrl } } = supabase.storage
      .from('avatars')
      .getPublicUrl(filePath);

    const { error: updateError } = await supabase
      .from('profiles')
      .update({ avatar_url: publicUrl })
      .eq('user_id', user.id);

    if (updateError) {
      toast.error('Failed to update profile picture');
    } else {
      toast.success('Profile picture updated');
      await refreshProfile();
    }
    setUploading(false);
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  if (authLoading) {
    return (
      <Layout>
        <div className="container py-8">
          <Skeleton className="h-64 w-full" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container py-8 md:py-12">
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Profile Card */}
          <div className="lg:col-span-1">
            <Card className="sticky top-24">
              <CardHeader className="text-center">
                <div className="relative mx-auto mb-4">
                  <Avatar className="h-24 w-24 border-4 border-primary/20">
                    <AvatarImage src={profile?.avatar_url || undefined} alt={profile?.name} />
                    <AvatarFallback className="bg-primary text-primary-foreground text-2xl">
                      {profile?.name ? getInitials(profile.name) : 'U'}
                    </AvatarFallback>
                  </Avatar>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="absolute bottom-0 right-0 p-2 bg-primary text-primary-foreground rounded-full hover:bg-primary/90 transition-colors disabled:opacity-50"
                  >
                    {uploading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Camera className="h-4 w-4" />
                    )}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarUpload}
                    className="hidden"
                  />
                </div>
                <CardTitle className="font-display text-xl">{profile?.name}</CardTitle>
                <p className="text-sm text-muted-foreground">{user?.email}</p>
                {profile?.bio && (
                  <p className="text-sm text-muted-foreground mt-2">{profile.bio}</p>
                )}
              </CardHeader>
              <CardContent>
                <div className="flex justify-center gap-4 text-center">
                  <div>
                    <p className="font-display text-2xl font-bold text-primary">{posts.length}</p>
                    <p className="text-xs text-muted-foreground">Posts</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Main Content */}
          <div className="lg:col-span-2">
            <Tabs defaultValue="posts">
              {isModerator && (
                <Card className="mb-6 border-primary/30 bg-primary/5">
                  <CardContent className="flex items-center justify-between gap-4 py-4">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                        <ShieldCheck className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-display font-semibold">Moderator Dashboard</p>
                        <p className="text-sm text-muted-foreground">Review pending posts from your university</p>
                      </div>
                    </div>
                    <Button onClick={() => navigate('/moderation')}>Open</Button>
                  </CardContent>
                </Card>
              )}

              <TabsList className="mb-6">
                <TabsTrigger value="posts" className="gap-2">
                  <BookOpen className="h-4 w-4" />
                  My Posts
                </TabsTrigger>
                <TabsTrigger value="edit" className="gap-2">
                  <PenSquare className="h-4 w-4" />
                  Edit Profile
                </TabsTrigger>
              </TabsList>

              <TabsContent value="posts">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="font-display text-xl font-semibold">Your Posts</h2>
                  <Button onClick={() => navigate('/create-post')}>
                    <PenSquare className="h-4 w-4 mr-2" />
                    Create Post
                  </Button>
                </div>

                {postsLoading ? (
                  <div className="grid gap-6 md:grid-cols-2">
                    {[...Array(4)].map((_, i) => (
                      <Skeleton key={i} className="h-64" />
                    ))}
                  </div>
                ) : posts.length === 0 ? (
                  <Card className="py-12 text-center">
                    <BookOpen className="h-12 w-12 text-muted-foreground/30 mx-auto mb-4" />
                    <h3 className="font-display text-lg font-semibold mb-2">No posts yet</h3>
                    <p className="text-muted-foreground mb-4">Share your first research or blog post</p>
                    <Button onClick={() => navigate('/create-post')}>Create Your First Post</Button>
                  </Card>
                ) : (
                  <div className="grid gap-6 md:grid-cols-2">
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
              </TabsContent>

              <TabsContent value="edit">
                <Card>
                  <CardHeader>
                    <CardTitle className="font-display">Edit Profile</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleUpdateProfile} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="name">Full Name</Label>
                        <Input
                          id="name"
                          value={formData.name}
                          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                          placeholder="Your full name"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="bio">Bio</Label>
                        <Textarea
                          id="bio"
                          value={formData.bio}
                          onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                          placeholder="Tell us about yourself..."
                          rows={4}
                        />
                      </div>
                      <Button type="submit" disabled={updating}>
                        {updating ? (
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                          <Save className="h-4 w-4 mr-2" />
                        )}
                        Save Changes
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    </Layout>
  );
}
