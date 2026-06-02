import { Button } from '@/components/ui/button';
import { FileText, BookOpen, Lightbulb, LayoutGrid } from 'lucide-react';

interface CategoryFilterProps {
  activeCategory: string | null;
  onCategoryChange: (category: string | null) => void;
}

const categories = [
  { value: null, label: 'All Posts', icon: LayoutGrid },
  { value: 'research_paper', label: 'Research Papers', icon: FileText },
  { value: 'blog', label: 'Blogs', icon: BookOpen },
  { value: 'material', label: 'Materials', icon: Lightbulb },
];

export function CategoryFilter({ activeCategory, onCategoryChange }: CategoryFilterProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {categories.map((category) => {
        const Icon = category.icon;
        const isActive = activeCategory === category.value;
        
        return (
          <Button
            key={category.label}
            variant={isActive ? 'default' : 'outline'}
            size="sm"
            onClick={() => onCategoryChange(category.value)}
            className="gap-2"
          >
            <Icon className="h-4 w-4" />
            <span className="hidden sm:inline">{category.label}</span>
          </Button>
        );
      })}
    </div>
  );
}
