
import { useState } from 'react';
import { Plus, Edit, Trash2, Image, Save, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { WorkHeader } from '@/components/dashboard/WorkArea';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import HeroImage from '@/components/home/hero/HeroImage';
import { Id } from "../../../convex/_generated/dataModel";

interface HeroSlide {
  _id: Id<"hero_slides">;
  title: string;
  subtitle?: string;
  description: string;
  category?: string;
  imageUrl: string;
  ctaText?: string;
  ctaLink?: string;
  stat?: string;
  statLabel?: string;
  order: number;
  isActive: boolean;
}

const AdminHeroSlides = () => {
  const [editingSlide, setEditingSlide] = useState<HeroSlide | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [formData, setFormData] = useState<Partial<HeroSlide>>({
    title: '',
    subtitle: '',
    description: '',
    category: '',
    imageUrl: '',
    stat: '',
    statLabel: '', ctaText: 'Get Legal Help', ctaLink: '/legal-help', order: 1, isActive: true
  });
  const { toast } = useToast();

  const slides = useQuery(api.hero.get) || [];
  const createSlide = useMutation(api.hero.create);
  const updateSlide = useMutation(api.hero.update);
  const deleteSlide = useMutation(api.hero.remove);
  const generateUploadUrl = useMutation(api.media.generateUploadUrl);
  const saveMedia = useMutation(api.media.saveMedia);

  const handleSave = async () => {
    if (!formData.title || !formData.description) {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    if (formData.ctaLink && !/^\/(?!\/)/.test(formData.ctaLink)) {
      toast({ title: 'Check button destination', description: 'Use a website path such as /legal-help or /news.', variant: 'destructive' });
      return;
    }
    if (!Number.isSafeInteger(formData.order) || (formData.order ?? 0) < 1) {
      toast({ title: 'Check slide order', description: 'Use a whole number starting at 1.', variant: 'destructive' });
      return;
    }
    try {
      if (editingSlide) {
        await updateSlide({
          id: editingSlide._id,
          title: formData.title!,
          subtitle: formData.subtitle,
          description: formData.description!,
          category: formData.category,
          imageUrl: formData.imageUrl || '/lovable-uploads/09086165-bb32-43b3-ae0a-b266fd207f36.png',
          stat: formData.stat,
          statLabel: formData.statLabel,
          ctaText: formData.ctaText?.trim(),
          ctaLink: formData.ctaLink?.trim(),
          order: formData.order ?? editingSlide.order,
          isActive: formData.isActive ?? editingSlide.isActive,
        });
        toast({ title: 'Success', description: 'Hero slide updated successfully' });
      } else {
        if (slides.length >= 5) {
          toast({
            title: "Maximum Reached",
            description: "You can only have a maximum of 5 hero slides",
            variant: "destructive",
          });
          return;
        }
        await createSlide({
          title: formData.title!,
          subtitle: formData.subtitle,
          description: formData.description!,
          category: formData.category,
          imageUrl: formData.imageUrl || '/lovable-uploads/09086165-bb32-43b3-ae0a-b266fd207f36.png',
          stat: formData.stat,
          statLabel: formData.statLabel,
          ctaText: formData.ctaText?.trim(),
          ctaLink: formData.ctaLink?.trim(),
          order: formData.order ?? slides.length + 1,
          isActive: formData.isActive ?? true,
        });
        toast({ title: 'Success', description: 'Hero slide created successfully' });
      }
      resetForm();
    } catch (error) {
      console.error(error);
      toast({ title: 'Error', description: 'Failed to save hero slide.' });
    }
  };

  const handleDelete = async (id: Id<"hero_slides">) => {
    if (slides.length <= 1) {
      toast({
        title: "Cannot Delete",
        description: "You must have at least one hero slide",
        variant: "destructive",
      });
      return;
    }

    try {
      await deleteSlide({ id });
      toast({ title: 'Success', description: 'Hero slide deleted successfully' });
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to delete hero slide.' });
    }
  };

  const handleEdit = (slide: HeroSlide) => {
    setEditingSlide(slide);
    setFormData(slide);
    setIsDialogOpen(true);
  };

  const resetForm = () => {
    setEditingSlide(null);
    setFormData({
      title: '',
      subtitle: '',
      description: '',
      category: '',
      imageUrl: '',
      stat: '',
      statLabel: '', ctaText: 'Get Legal Help', ctaLink: '/legal-help', order: Math.max(0,...slides.map(slide => slide.order)) + 1, isActive: true
    });
    setIsDialogOpen(false);
  };

  // Image compression utility for faster uploads and optimized hero images
  const compressImage = (file: File, maxWidth: number = 1920): Promise<File> => {
    return new Promise((resolve) => {
      // Don't compress SVGs, GIFs, or non-images
      if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.type === 'image/svg+xml') {
        resolve(file);
        return;
      }

      const img = new window.Image();
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      img.onload = () => {
        let { width, height } = img;

        // Only scale down if wider than maxWidth
        if (width <= maxWidth) {
          resolve(file);
          return;
        }

        const ratio = maxWidth / width;
        width = maxWidth;
        height = Math.round(height * ratio);

        canvas.width = width;
        canvas.height = height;
        ctx?.drawImage(img, 0, 0, width, height);

        // For JPEGs and WebPs we can reduce quality, PNGs ignore quality parameter
        canvas.toBlob(
          (blob) => {
            if (blob) {
              const compressedFile = new File([blob], file.name, {
                type: file.type,
                lastModified: Date.now(),
              });
              console.log(`[OPTIMIZATION] Compressed ${file.name}: ${(file.size / 1024).toFixed(0)}KB → ${(blob.size / 1024).toFixed(0)}KB`);
              resolve(compressedFile);
            } else {
              resolve(file);
            }
          },
          file.type,
          0.85 // 85% quality for hero images to retain visual fidelity
        );
      };

      img.onerror = () => resolve(file);
      img.src = URL.createObjectURL(file);
    });
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const originalFile = event.target.files?.[0];
    if (originalFile) {
      // 1. Client-side validation
      if (originalFile.size > 20 * 1024 * 1024) {
        toast({ title: 'Error', description: 'File exceeds 20MB limit.', variant: 'destructive' });
        return;
      }

      try {
        setUploadingImage(true);
        // 2. Client-side compression
        const file = await compressImage(originalFile);

        // 3. Generate upload URL
        const postUrl = await generateUploadUrl();
        
        // 4. Upload to Convex Storage
        const result = await fetch(postUrl, {
          method: "POST",
          headers: { "Content-Type": file.type },
          body: file,
        });
        
        if (!result.ok) {
           throw new Error("Failed to upload to Convex Storage");
        }
        
        const { storageId } = await result.json();
        
        // 5. Server-side validation via saveMedia
        // This ensures the uploaded file is valid before we save the ID
        const imageUrl = await saveMedia({
            storageId,
            name: file.name,
            type: file.type,
            size: file.size,
        });

        setFormData((prev) => ({ ...prev, imageUrl }));
        toast({ title: 'Success', description: 'Image uploaded successfully.' });
      } catch (error: unknown) {
        console.error(error);
        toast({
          title: 'Error',
          description: error instanceof Error ? error.message : 'Failed to upload image.',
          variant: 'destructive',
        });
      } finally { setUploadingImage(false); }
    }
  };

  return (
    <div className="space-y-6">
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <WorkHeader
          eyebrow="Website & publishing"
          title="Hero Slides"
          description="These slides appear on the homepage. Edit images, text, buttons, order, and visibility (maximum 5 slides)."
          action={
            <DialogTrigger asChild>
              <Button
                onClick={() => resetForm()}
                disabled={slides.length >= 5}
                className="flex items-center gap-2 shrink-0"
              >
                <Plus className="h-4 w-4" />
                Add New Slide {slides.length >= 5 && '(Max Reached)'}
              </Button>
            </DialogTrigger>
          }
        />
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>
                {editingSlide ? 'Edit Hero Slide' : 'Add New Hero Slide'}
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Title *</label>
                <Input
                  value={formData.title || ''}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Enter slide title"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Subtitle</label>
                <Input
                  value={formData.subtitle || ''}
                  onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })}
                  placeholder="Enter slide subtitle"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Category</label>
                <Input
                  value={formData.category || ''}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  placeholder="e.g., Legal Empowerment"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Description *</label>
                <Textarea
                  value={formData.description || ''}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Enter slide description"
                  rows={4}
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Background Image</label>
                <input type="file" aria-label="Hero background image" accept="image/*" disabled={uploadingImage} onChange={handleFileChange} />
                <p className="mt-2 text-xs text-gray-500">Use a landscape photo, ideally 1920 × 1080 pixels. Keep faces and important details away from the left-hand text area; check the homepage on mobile too.</p>
                {uploadingImage && <p role="status" className="mt-2 text-sm text-gray-600">Uploading and security-checking the image…</p>}
                {formData.imageUrl && (
                  <p className="text-xs text-gray-500 mt-1 break-all">{formData.imageUrl}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <label className="text-sm">Button text<Input aria-label="Button text" value={formData.ctaText || ''} onChange={e => setFormData({...formData, ctaText:e.target.value})} /></label>
                <label className="text-sm">Button destination<Input aria-label="Button destination" placeholder="/legal-help" value={formData.ctaLink || ''} onChange={e => setFormData({...formData, ctaLink:e.target.value})} /></label>
                <label className="text-sm">Display order<Input aria-label="Display order" type="number" min={1} step={1} value={formData.order ?? 1} onChange={e => setFormData({...formData, order:Number(e.target.value)})} /></label>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={formData.isActive ?? true} onChange={e => setFormData({...formData,isActive:e.target.checked})} />Show this slide on the website</label>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Statistic</label>
                  <Input
                    value={formData.stat || ''}
                    onChange={(e) => setFormData({ ...formData, stat: e.target.value })}
                    placeholder="e.g., 426,000+"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Statistic Label</label>
                  <Input
                    value={formData.statLabel || ''}
                    onChange={(e) => setFormData({ ...formData, statLabel: e.target.value })}
                    placeholder="e.g., Lives Transformed"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button variant="outline" onClick={resetForm}>
                  <X className="h-4 w-4 mr-2" />
                  Cancel
                </Button>
                <Button onClick={handleSave} disabled={uploadingImage}>
                  <Save className="h-4 w-4 mr-2" />
                  {editingSlide ? 'Update Slide' : 'Create Slide'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

      <div className="grid gap-6">
        {slides.map((slide, index) => (
          <Card key={slide._id}>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <span className="bg-primary text-white px-2 py-1 rounded text-sm">
                  Slide {index + 1}
                </span>
                {slide.title}
              </CardTitle>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleEdit(slide)}
                >
                  <Edit className="h-4 w-4" /><span className="sr-only">Edit {slide.title}</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDelete(slide._id)}
                  disabled={slides.length <= 1}
                >
                  <Trash2 className="h-4 w-4" /><span className="sr-only">Delete {slide.title}</span>
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600 mb-2">
                    <strong>Display:</strong> {slide.isActive ? "Visible" : "Hidden"} · Order {slide.order}<br /><strong>Category:</strong> {slide.category}
                  </p>
                  <p className="text-sm text-gray-600 mb-2">
                    <strong>Subtitle:</strong> {slide.subtitle}
                  </p>
                  <p className="text-sm text-gray-600 mb-2">
                    <strong>Description:</strong> {slide.description.substring(0, 150)}...
                  </p>
                  <p className="text-sm text-gray-600">
                    <strong>Button:</strong> {slide.ctaText || "Default button"} → {slide.ctaLink || "/legal-help"}<br /><strong>Stat:</strong> {slide.stat} {slide.statLabel}
                  </p>
                </div>
                <div className="flex items-center justify-center">
                  {slide.imageUrl ? (
                    <HeroImage
                      src={slide.imageUrl}
                      alt={slide.title}
                      className="w-full max-w-xs h-32 object-cover rounded-lg"
                    />
                  ) : (
                    <div className="w-full max-w-xs h-32 bg-gray-200 rounded-lg flex items-center justify-center">
                      <Image className="h-8 w-8 text-gray-400" />
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};

export default AdminHeroSlides;
