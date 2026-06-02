import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Sparkles, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface AiSummaryProps {
  title: string;
  content: string;
}

export function AiSummary({ title, content }: AiSummaryProps) {
  const [summary, setSummary] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSummarize = async () => {
    setLoading(true);
    const { data, error } = await supabase.functions.invoke('summarize-post', {
      body: { title, content },
    });
    setLoading(false);

    if (error) {
      toast.error(error.message || 'Failed to generate summary');
      return;
    }
    if (data?.error) {
      toast.error(data.error);
      return;
    }
    setSummary(data?.summary || '');
  };

  if (!summary) {
    return (
      <Button variant="outline" onClick={handleSummarize} disabled={loading} className="gap-2">
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Sparkles className="h-4 w-4" />
        )}
        {loading ? 'Generating…' : 'AI Summary'}
      </Button>
    );
  }

  return (
    <Card className="border-primary/30 bg-primary/5">
      <CardContent className="p-4 space-y-2">
        <div className="flex items-center gap-2 text-sm font-medium text-primary">
          <Sparkles className="h-4 w-4" />
          AI Summary
        </div>
        <p className="text-foreground leading-relaxed">{summary}</p>
        <Button
          size="sm"
          variant="ghost"
          onClick={handleSummarize}
          disabled={loading}
          className="text-xs"
        >
          {loading ? 'Regenerating…' : 'Regenerate'}
        </Button>
      </CardContent>
    </Card>
  );
}
