import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { format } from 'date-fns';
import { Calendar, FileText, BookOpen, Lightbulb, Download, ArrowLeft, Edit, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { CiteDialog } from '@/components/posts/CiteDialog';
import { AiSummary } from '@/components/posts/AiSummary';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

interface PostData {
  id: string;
  title: string;
  content: string;
  category: 'research_paper' | 'blog' | 'material';
  tags: string[] | null;
  attachment_url: string | null;
  created_at: string;
  updated_at: string;
  user_id: string;
  status: string;
  authors: string | null;
  publication_year: number | null;
  journal: string | null;
  publisher: string | null;
  doi: string | null;
  url: string | null;
  profiles: {
    name: string;
    avatar_url: string | null;
    bio: string | null;
  };
}

const categoryConfig = {
  research_paper: {
    label: 'Research Paper',
    icon: FileText,
    className: 'bg-primary/10 text-primary border-primary/20',
  },
  blog: {
    label: 'Blog',
    icon: BookOpen,
    className: 'bg-accent/10 text-accent border-accent/20',
  },
  material: {
    label: 'Material',
    icon: Lightbulb,
    className: 'bg-warning/10 text-warning border-warning/20',
  },
};

export default function Post() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  
  const [post, setPost] = useState<PostData | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (id) {
      fetchPost();
    }
  }, [id]);

  const fetchPost = async () => {
    const { data, error } = await supabase
      .from('posts')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !data) {
      toast.error('Post not found');
      navigate('/');
      return;
    }

    const { data: profileData } = await supabase
      .from('profiles')
      .select('name, avatar_url, bio')
      .eq('user_id', data.user_id)
      .single();

    if (profileData) {
      setPost({ ...data, profiles: profileData } as PostData);
    }
    setLoading(false);
  };

  const handleDelete = async () => {
    if (!post) return;
    
    setDeleting(true);
    const { error } = await supabase
      .from('posts')
      .delete()
      .eq('id', post.id);

    if (error) {
      toast.error('Failed to delete post');
    } else {
      toast.success('Post deleted successfully');
      navigate('/');
    }
    setDeleting(false);
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const canEdit = user && post && (user.id === post.user_id || isAdmin);

  if (loading) {
    return (
      <Layout>
        <div className="container py-8 max-w-4xl">
          <Skeleton className="h-8 w-32 mb-8" />
          <Skeleton className="h-12 w-3/4 mb-4" />
          <Skeleton className="h-6 w-48 mb-8" />
          <Skeleton className="h-64 w-full" />
        </div>
      </Layout>
    );
  }

  if (!post) {
    return (
      <Layout>
        <div className="container py-8 text-center">
          <h1 className="font-display text-2xl">Post not found</h1>
        </div>
      </Layout>
    );
  }

  const config = categoryConfig[post.category];
  const Icon = config.icon;

  return (
    <Layout>
      <article className="container py-8 md:py-12 max-w-4xl">
        {/* Back Button */}
        <Button
          variant="ghost"
          onClick={() => navigate(-1)}
          className="mb-6 gap-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Button>

        {post.status !== 'approved' && (
          <div className={`mb-6 rounded-lg border p-4 ${
            post.status === 'pending'
              ? 'border-warning/30 bg-warning/10 text-warning-foreground'
              : 'border-destructive/30 bg-destructive/10 text-destructive-foreground'
          }`}>
            <p className="text-sm font-medium">
              {post.status === 'pending'
                ? '⏳ This post is awaiting admin/moderator approval. It is not visible on the public home page yet.'
                : '🚫 This post was rejected by a moderator. It is not visible on the public home page.'}
            </p>
          </div>
        )}

        {/* Header */}
        <header className="mb-8">
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <Badge variant="outline" className={`${config.className} flex items-center gap-1`}>
              <Icon className="h-3 w-3" />
              {config.label}
            </Badge>
            <div className="flex items-center gap-1 text-muted-foreground text-sm">
              <Calendar className="h-4 w-4" />
              {format(new Date(post.created_at), 'MMMM d, yyyy')}
            </div>
          </div>
          
          <h1 className="font-display text-3xl md:text-4xl lg:text-5xl font-bold text-foreground mb-6">
            {post.title}
          </h1>

          {/* Author */}
          <div className="flex items-center gap-4">
            <Avatar className="h-12 w-12 border-2 border-primary/20">
              <AvatarImage src={post.profiles.avatar_url || undefined} alt={post.profiles.name} />
              <AvatarFallback className="bg-primary text-primary-foreground">
                {getInitials(post.profiles.name)}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="font-medium text-foreground">{post.profiles.name}</p>
              {post.profiles.bio && (
                <p className="text-sm text-muted-foreground line-clamp-1">{post.profiles.bio}</p>
              )}
            </div>
          </div>
        </header>

        {/* Tags */}
        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-8">
            {post.tags.map((tag, index) => (
              <Badge key={index} variant="secondary">
                {tag}
              </Badge>
            ))}
          </div>
        )}

        {/* Content */}
        <Card className="mb-8">
          <CardContent className="p-6 md:p-8">
            <div className="prose prose-lg max-w-none text-foreground">
              {post.content.split('\n').map((paragraph, index) => (
                <p key={index} className="mb-4 last:mb-0 leading-relaxed">
                  {paragraph}
                </p>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* AI Summary + Cite (research papers get both, others get summary) */}
        <div className="mb-8 flex flex-wrap gap-3">
          <AiSummary title={post.title} content={post.content} />
          {post.category === 'research_paper' && (
            <CiteDialog
              postId={post.id}
              source={{
                title: post.title,
                authors: post.authors,
                publication_year: post.publication_year,
                journal: post.journal,
                publisher: post.publisher,
                doi: post.doi,
                url: post.url,
                fallback_author: post.profiles.name,
                fallback_year: new Date(post.created_at).getFullYear(),
              }}
            />
          )}
        </div>

        {/* Attachment */}
        {post.attachment_url && (
          <Card className="mb-8">
            <CardContent className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <FileText className="h-8 w-8 text-primary" />
                <div>
                  <p className="font-medium">Attachment</p>
                  <p className="text-sm text-muted-foreground">Download the attached file</p>
                </div>
              </div>
              <Button asChild>
                <a href={post.attachment_url} target="_blank" rel="noopener noreferrer">
                  <Download className="h-4 w-4 mr-2" />
                  Download
                </a>
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Actions */}
        {canEdit && (
          <div className="flex gap-4">
            <Button variant="outline" onClick={() => navigate(`/edit-post/${post.id}`)}>
              <Edit className="h-4 w-4 mr-2" />
              Edit Post
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive">
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete Post
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This action cannot be undone. This will permanently delete your post.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDelete} disabled={deleting}>
                    {deleting ? 'Deleting...' : 'Delete'}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}
      </article>
    </Layout>
  );
}
