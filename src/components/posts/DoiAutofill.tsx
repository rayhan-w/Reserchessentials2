import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Sparkles, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

export interface CitationFields {
  title?: string;
  authors?: string;
  publication_year?: number;
  journal?: string;
  publisher?: string;
  doi?: string;
  url?: string;
}

interface DoiAutofillProps {
  onResult: (fields: CitationFields) => void;
}

export function DoiAutofill({ onResult }: DoiAutofillProps) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const handleFetch = async () => {
    if (!input.trim()) {
      toast.error('Enter a DOI or paper URL');
      return;
    }
    setLoading(true);
    const { data, error } = await supabase.functions.invoke('fetch-citation-from-doi', {
      body: { input: input.trim() },
    });
    setLoading(false);

    if (error) {
      toast.error(error.message || 'Could not fetch citation');
      return;
    }
    if (data?.error) {
      toast.error(data.error);
      return;
    }
    onResult(data as CitationFields);
    toast.success('Citation fields auto-filled');
  };

  return (
    <div className="space-y-2 rounded-md border border-dashed border-primary/40 bg-primary/5 p-3">
      <Label htmlFor="doi-autofill" className="flex items-center gap-2 text-sm">
        <Sparkles className="h-4 w-4 text-primary" />
        AI auto-fill from DOI or URL
      </Label>
      <div className="flex gap-2">
        <Input
          id="doi-autofill"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="10.1038/s41586-024-00001 or paper URL"
          disabled={loading}
        />
        <Button type="button" onClick={handleFetch} disabled={loading} variant="secondary">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Fetch'}
        </Button>
      </div>
    </div>
  );
}
