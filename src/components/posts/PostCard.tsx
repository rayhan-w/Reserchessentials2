import { Link } from 'react-router-dom';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Calendar, FileText, BookOpen, Lightbulb } from 'lucide-react';
import { format } from 'date-fns';

interface Author {
  name: string;
  avatar_url: string | null;
}

interface PostCardProps {
  id: string;
  title: string;
  content: string;
  category: 'research_paper' | 'blog' | 'material';
  author: Author;
  createdAt: string;
  tags?: string[];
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

export function PostCard({ id, title, content, category, author, createdAt, tags }: PostCardProps) {
  const config = categoryConfig[category];
  const Icon = config.icon;

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const stripHtml = (html: string) => {
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || '';
  };

  const excerpt = stripHtml(content).slice(0, 150) + (content.length > 150 ? '...' : '');

  return (
    <Link to={`/post/${id}`}>
      <Card className="group h-full hover:shadow-lg transition-all duration-300 hover:-translate-y-1 border-border/50 bg-card">
        <CardHeader className="space-y-3">
          <div className="flex items-center gap-2">
            <Badge variant="outline" className={`${config.className} flex items-center gap-1`}>
              <Icon className="h-3 w-3" />
              {config.label}
            </Badge>
          </div>
          <h3 className="font-display text-xl font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-2">
            {title}
          </h3>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-sm line-clamp-3">{excerpt}</p>
          {tags && tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-3">
              {tags.slice(0, 3).map((tag, index) => (
                <Badge key={index} variant="secondary" className="text-xs">
                  {tag}
                </Badge>
              ))}
              {tags.length > 3 && (
                <Badge variant="secondary" className="text-xs">
                  +{tags.length - 3}
                </Badge>
              )}
            </div>
          )}
        </CardContent>
        <CardFooter className="flex items-center justify-between pt-4 border-t border-border/50">
          <div className="flex items-center gap-2">
            <Avatar className="h-8 w-8">
              <AvatarImage src={author.avatar_url || undefined} alt={author.name} />
              <AvatarFallback className="bg-secondary text-secondary-foreground text-xs">
                {getInitials(author.name)}
              </AvatarFallback>
            </Avatar>
            <span className="text-sm font-medium text-foreground">{author.name}</span>
          </div>
          <div className="flex items-center gap-1 text-muted-foreground text-xs">
            <Calendar className="h-3 w-3" />
            {format(new Date(createdAt), 'MMM d, yyyy')}
          </div>
        </CardFooter>
      </Card>
    </Link>
  );
}
