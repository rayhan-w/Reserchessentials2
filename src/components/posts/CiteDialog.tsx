import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Quote, Copy, Check, BookmarkPlus, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  CitationSource,
  formatAPA,
  formatMLA,
  formatBibTeX,
} from '@/lib/citations';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/lib/auth';
import { useNavigate } from 'react-router-dom';

interface CiteDialogProps {
  source: CitationSource;
  postId?: string;
}

export function CiteDialog({ source, postId }: CiteDialogProps) {
  const [copied, setCopied] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();

  const handleSave = async () => {
    if (!user) {
      toast.error('Please sign in to save citations');
      navigate('/auth');
      return;
    }
    setSaving(true);
    const { error } = await supabase.from('saved_citations').insert({
      user_id: user.id,
      post_id: postId || null,
      title: source.title,
      authors: source.authors || source.fallback_author || null,
      publication_year: source.publication_year || source.fallback_year || null,
      journal: source.journal || null,
      publisher: source.publisher || null,
      doi: source.doi || null,
      url: source.url || null,
    });
    setSaving(false);
    if (error) {
      toast.error('Failed to save');
    } else {
      toast.success('Saved to your library');
    }
  };

  const citations = {
    apa: formatAPA(source),
    mla: formatMLA(source),
    bibtex: formatBibTeX(source),
  };

  const handleCopy = async (format: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(format);
      toast.success(`${format.toUpperCase()} citation copied`);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      toast.error('Failed to copy');
    }
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <Quote className="h-4 w-4" />
          Cite this paper
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display">Cite this paper</DialogTitle>
          <DialogDescription>
            Choose a format and copy the citation to your clipboard.
          </DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="apa" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="apa">APA</TabsTrigger>
            <TabsTrigger value="mla">MLA</TabsTrigger>
            <TabsTrigger value="bibtex">BibTeX</TabsTrigger>
          </TabsList>
          {(['apa', 'mla', 'bibtex'] as const).map((fmt) => (
            <TabsContent key={fmt} value={fmt} className="mt-4">
              <div className="relative rounded-lg border bg-muted p-4">
                <pre className="whitespace-pre-wrap break-words pr-12 font-mono text-sm text-foreground">
                  {citations[fmt]}
                </pre>
                <Button
                  size="icon"
                  variant="ghost"
                  className="absolute top-2 right-2"
                  onClick={() => handleCopy(fmt, citations[fmt])}
                  aria-label={`Copy ${fmt.toUpperCase()} citation`}
                >
                  {copied === fmt ? (
                    <Check className="h-4 w-4 text-primary" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </TabsContent>
          ))}
        </Tabs>
        <div className="flex justify-end pt-2">
          <Button onClick={handleSave} disabled={saving} className="gap-2">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <BookmarkPlus className="h-4 w-4" />}
            Save to Library
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
