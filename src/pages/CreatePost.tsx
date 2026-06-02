import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Loader2, FileText, BookOpen, Lightbulb, Upload, X } from 'lucide-react';
import { DoiAutofill, CitationFields } from '@/components/posts/DoiAutofill';

interface University { id: string; name: string; }

export default function CreatePost() {
  const { user, profile, loading: authLoading, isAdmin, moderatorUniversityIds } = useAuth();
  const navigate = useNavigate();
  
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [universityName, setUniversityName] = useState<string>('');
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    category: '' as 'research_paper' | 'blog' | 'material' | '',
    tags: '',
    attachment_url: '',
    authors: '',
    publication_year: '',
    journal: '',
    publisher: '',
    doi: '',
    url: '',
  });
  const [attachmentName, setAttachmentName] = useState('');

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/auth');
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (!profile?.university_id) return;
    supabase.from('universities').select('name').eq('id', profile.university_id).single().then(({ data }) => {
      if (data) setUniversityName(data.name);
    });
  }, [profile?.university_id]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error('File must be less than 10MB');
      return;
    }

    setUploading(true);
    const fileExt = file.name.split('.').pop();
    const filePath = `${user.id}/${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage
      .from('attachments')
      .upload(filePath, file);

    if (uploadError) {
      toast.error('Failed to upload file');
      setUploading(false);
      return;
    }

    const { data: { publicUrl } } = supabase.storage
      .from('attachments')
      .getPublicUrl(filePath);

    setFormData({ ...formData, attachment_url: publicUrl });
    setAttachmentName(file.name);
    toast.success('File uploaded successfully');
    setUploading(false);
  };

  const removeAttachment = () => {
    setFormData({ ...formData, attachment_url: '' });
    setAttachmentName('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (!formData.title.trim()) {
      toast.error('Please enter a title');
      return;
    }

    if (!formData.content.trim()) {
      toast.error('Please enter content');
      return;
    }

    if (!formData.category) {
      toast.error('Please select a category');
      return;
    }

    setLoading(true);
    const tags = formData.tags
      .split(',')
      .map(tag => tag.trim())
      .filter(tag => tag.length > 0);

    const isPaper = formData.category === 'research_paper';
    const yearNum = formData.publication_year ? parseInt(formData.publication_year, 10) : null;
    const universityId = profile?.university_id || null;
    const autoApprove = isAdmin || (universityId !== null && moderatorUniversityIds.includes(universityId));
    const status = autoApprove ? 'approved' : 'pending';

    const { data, error } = await supabase
      .from('posts')
      .insert({
        user_id: user.id,
        title: formData.title.trim(),
        content: formData.content.trim(),
        category: formData.category,
        tags: tags.length > 0 ? tags : null,
        attachment_url: formData.attachment_url || null,
        university_id: universityId,
        status,
        approved_by: autoApprove ? user.id : null,
        approved_at: autoApprove ? new Date().toISOString() : null,
        authors: isPaper && formData.authors.trim() ? formData.authors.trim() : null,
        publication_year: isPaper && yearNum && !isNaN(yearNum) ? yearNum : null,
        journal: isPaper && formData.journal.trim() ? formData.journal.trim() : null,
        publisher: isPaper && formData.publisher.trim() ? formData.publisher.trim() : null,
        doi: isPaper && formData.doi.trim() ? formData.doi.trim() : null,
        url: isPaper && formData.url.trim() ? formData.url.trim() : null,
      })
      .select()
      .single();

    if (error) {
      toast.error('Failed to create post');
    } else {
      if (autoApprove) {
        toast.success('Post published!');
        navigate(`/post/${data.id}`);
      } else {
        toast.success('Post submitted! Awaiting admin/moderator approval before going live.');
        navigate(`/profile`);
      }
    }
    setLoading(false);
  };

  const categoryOptions = [
    { value: 'research_paper', label: 'Research Paper', icon: FileText, description: 'Academic research and studies' },
    { value: 'blog', label: 'Blog Post', icon: BookOpen, description: 'Articles and insights' },
    { value: 'material', label: 'Learning Material', icon: Lightbulb, description: 'Educational resources' },
  ];

  return (
    <Layout>
      <div className="container py-8 md:py-12 max-w-3xl">
        <Card className="shadow-elegant">
          <CardHeader>
            <CardTitle className="font-display text-2xl">Create New Post</CardTitle>
            <CardDescription>Share your research, insights, or learning materials with the community</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Enter a compelling title for your post"
                  className="text-lg"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="category">Category</Label>
                <Select
                  value={formData.category}
                  onValueChange={(value: 'research_paper' | 'blog' | 'material') => 
                    setFormData({ ...formData, category: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categoryOptions.map((option) => {
                      const Icon = option.icon;
                      return (
                        <SelectItem key={option.value} value={option.value}>
                          <div className="flex items-center gap-2">
                            <Icon className="h-4 w-4" />
                            <span>{option.label}</span>
                          </div>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>

              {universityName && (
                <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm">
                  <span className="text-muted-foreground">Posting under your university: </span>
                  <span className="font-medium text-foreground">{universityName}</span>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="content">Content</Label>
                <Textarea
                  id="content"
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  placeholder="Write your post content here..."
                  rows={12}
                  className="resize-y"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="tags">Tags (optional)</Label>
                <Input
                  id="tags"
                  value={formData.tags}
                  onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                  placeholder="Enter tags separated by commas (e.g., machine learning, AI, research)"
                />
              </div>

              {formData.category === 'research_paper' && (
                <div className="space-y-4 rounded-lg border border-border bg-muted/30 p-4">
                  <div>
                    <h3 className="font-medium text-foreground">Citation details (optional)</h3>
                    <p className="text-sm text-muted-foreground">
                      Used to generate APA, MLA, and BibTeX citations. Leave blank to auto-fill from your profile and post date.
                    </p>
                  </div>
                  <DoiAutofill
                    onResult={(f: CitationFields) =>
                      setFormData((prev) => ({
                        ...prev,
                        title: f.title || prev.title,
                        authors: f.authors || prev.authors,
                        publication_year: f.publication_year
                          ? String(f.publication_year)
                          : prev.publication_year,
                        journal: f.journal || prev.journal,
                        publisher: f.publisher || prev.publisher,
                        doi: f.doi || prev.doi,
                        url: f.url || prev.url,
                      }))
                    }
                  />
                  <div className="space-y-2">
                    <Label htmlFor="authors">Authors</Label>
                    <Input
                      id="authors"
                      value={formData.authors}
                      onChange={(e) => setFormData({ ...formData, authors: e.target.value })}
                      placeholder="e.g., Jane Doe, John Smith"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="publication_year">Year</Label>
                      <Input
                        id="publication_year"
                        type="number"
                        value={formData.publication_year}
                        onChange={(e) => setFormData({ ...formData, publication_year: e.target.value })}
                        placeholder="e.g., 2024"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="journal">Journal</Label>
                      <Input
                        id="journal"
                        value={formData.journal}
                        onChange={(e) => setFormData({ ...formData, journal: e.target.value })}
                        placeholder="e.g., Nature"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="publisher">Publisher</Label>
                      <Input
                        id="publisher"
                        value={formData.publisher}
                        onChange={(e) => setFormData({ ...formData, publisher: e.target.value })}
                        placeholder="e.g., Springer"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="doi">DOI</Label>
                      <Input
                        id="doi"
                        value={formData.doi}
                        onChange={(e) => setFormData({ ...formData, doi: e.target.value })}
                        placeholder="e.g., 10.1038/s41586-024-00001"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="url">URL</Label>
                    <Input
                      id="url"
                      value={formData.url}
                      onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                      placeholder="https://..."
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <Label>Attachment (optional)</Label>
                {formData.attachment_url ? (
                  <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
                    <FileText className="h-5 w-5 text-primary" />
                    <span className="flex-1 text-sm truncate">{attachmentName}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={removeAttachment}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <div className="relative">
                    <input
                      type="file"
                      onChange={handleFileUpload}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      disabled={uploading}
                    />
                    <div className="flex items-center justify-center gap-2 p-6 border-2 border-dashed border-border rounded-lg hover:border-primary/50 transition-colors">
                      {uploading ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                      ) : (
                        <Upload className="h-5 w-5 text-muted-foreground" />
                      )}
                      <span className="text-sm text-muted-foreground">
                        {uploading ? 'Uploading...' : 'Click or drag to upload a file (PDF, DOC, etc.)'}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-4">
                <Button type="submit" disabled={loading} className="flex-1">
                  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Publish Post
                </Button>
                <Button type="button" variant="outline" onClick={() => navigate(-1)}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
