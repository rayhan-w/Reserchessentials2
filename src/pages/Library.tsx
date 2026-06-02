import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { toast } from 'sonner';
import { Search, Trash2, Download, BookMarked, ExternalLink, Copy } from 'lucide-react';
import { format } from 'date-fns';
import { formatAPA, formatMLA, formatBibTeX, CitationSource } from '@/lib/citations';

interface SavedCitation {
  id: string;
  post_id: string | null;
  title: string;
  authors: string | null;
  publication_year: number | null;
  journal: string | null;
  publisher: string | null;
  doi: string | null;
  url: string | null;
  notes: string | null;
  created_at: string;
}

export default function Library() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<SavedCitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!authLoading && !user) navigate('/auth');
  }, [user, authLoading, navigate]);

  const fetchItems = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('saved_citations')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) toast.error('Failed to load library');
    else setItems(data as SavedCitation[]);
    setLoading(false);
  };

  useEffect(() => {
    if (user) fetchItems();
  }, [user]);

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from('saved_citations').delete().eq('id', id);
    if (error) toast.error('Failed to remove');
    else {
      toast.success('Removed from library');
      setItems((prev) => prev.filter((i) => i.id !== id));
    }
  };

  const toSource = (c: SavedCitation): CitationSource => ({
    title: c.title,
    authors: c.authors,
    publication_year: c.publication_year,
    journal: c.journal,
    publisher: c.publisher,
    doi: c.doi,
    url: c.url,
  });

  const filtered = items.filter((c) => {
    const q = search.toLowerCase();
    return (
      c.title.toLowerCase().includes(q) ||
      (c.authors || '').toLowerCase().includes(q) ||
      (c.journal || '').toLowerCase().includes(q)
    );
  });

  const exportAll = (fmt: 'bibtex' | 'apa' | 'mla') => {
    if (filtered.length === 0) {
      toast.error('Nothing to export');
      return;
    }
    const formatter = fmt === 'bibtex' ? formatBibTeX : fmt === 'apa' ? formatAPA : formatMLA;
    const content = filtered.map((c) => formatter(toSource(c))).join('\n\n');
    const ext = fmt === 'bibtex' ? 'bib' : 'txt';
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `library-${fmt}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filtered.length} citation(s)`);
  };

  const copyOne = async (text: string) => {
    await navigator.clipboard.writeText(text);
    toast.success('Copied');
  };

  if (authLoading || !user) return null;

  return (
    <Layout>
      <div className="container py-8 max-w-5xl">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h1 className="font-display text-4xl font-bold flex items-center gap-3">
              <BookMarked className="h-8 w-8 text-primary" />
              My Citation Library
            </h1>
            <p className="text-muted-foreground mt-2">
              {items.length} saved citation{items.length === 1 ? '' : 's'}
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => exportAll('bibtex')} className="gap-2">
              <Download className="h-4 w-4" /> BibTeX
            </Button>
            <Button variant="outline" onClick={() => exportAll('apa')} className="gap-2">
              <Download className="h-4 w-4" /> APA
            </Button>
            <Button variant="outline" onClick={() => exportAll('mla')} className="gap-2">
              <Download className="h-4 w-4" /> MLA
            </Button>
          </div>
        </div>

        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by title, author, or journal..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        {loading ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-32 w-full" />)}
          </div>
        ) : filtered.length === 0 ? (
          <Card className="text-center py-12">
            <CardContent>
              <BookMarked className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">
                {items.length === 0
                  ? 'No saved citations yet. Open any post and click "Save to Library".'
                  : 'No matches for your search.'}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {filtered.map((c) => (
              <Card key={c.id}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <CardTitle className="font-display text-lg">
                        {c.post_id ? (
                          <Link to={`/post/${c.post_id}`} className="hover:text-primary">
                            {c.title}
                          </Link>
                        ) : (
                          c.title
                        )}
                      </CardTitle>
                      <CardDescription className="mt-1">
                        {c.authors || 'Unknown author'}
                        {c.publication_year && ` • ${c.publication_year}`}
                        {c.journal && ` • ${c.journal}`}
                      </CardDescription>
                      <p className="text-xs text-muted-foreground mt-2">
                        Saved {format(new Date(c.created_at), 'MMM d, yyyy')}
                      </p>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      {c.doi && (
                        <Button variant="ghost" size="icon" asChild>
                          <a
                            href={`https://doi.org/${c.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, '')}`}
                            target="_blank"
                            rel="noreferrer"
                            aria-label="Open DOI"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </a>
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
                            <AlertDialogTitle>Remove from library?</AlertDialogTitle>
                            <AlertDialogDescription>
                              "{c.title}" will be removed from your saved citations.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => handleDelete(c.id)}
                              className="bg-destructive"
                            >
                              Remove
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <Tabs defaultValue="apa">
                    <TabsList className="grid w-full grid-cols-3 max-w-sm">
                      <TabsTrigger value="apa">APA</TabsTrigger>
                      <TabsTrigger value="mla">MLA</TabsTrigger>
                      <TabsTrigger value="bibtex">BibTeX</TabsTrigger>
                    </TabsList>
                    {(['apa', 'mla', 'bibtex'] as const).map((fmt) => {
                      const text =
                        fmt === 'apa' ? formatAPA(toSource(c))
                        : fmt === 'mla' ? formatMLA(toSource(c))
                        : formatBibTeX(toSource(c));
                      return (
                        <TabsContent key={fmt} value={fmt} className="mt-3">
                          <div className="relative rounded-md border bg-muted p-3">
                            <pre className="whitespace-pre-wrap break-words pr-10 font-mono text-xs">
                              {text}
                            </pre>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="absolute top-1 right-1 h-7 w-7"
                              onClick={() => copyOne(text)}
                            >
                              <Copy className="h-3 w-3" />
                            </Button>
                          </div>
                        </TabsContent>
                      );
                    })}
                  </Tabs>
                  {c.notes && (
                    <p className="mt-3 text-sm text-muted-foreground italic border-l-2 border-primary/30 pl-3">
                      {c.notes}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
