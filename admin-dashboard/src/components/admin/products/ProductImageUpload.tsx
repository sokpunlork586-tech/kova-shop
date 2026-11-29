import { ArrowLeft, ArrowRight, ImagePlus, Star, Trash2, UploadCloud } from 'lucide-react';
import { useRef, useState } from 'react';
import type { ProductImageItem } from '../../../types/admin';

const ACCEPTED_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/avif',
]);
const MAX_FILE_BYTES = 10 * 1024 * 1024;

interface ProductImageUploadProps {
  images: ProductImageItem[];
  error?: string;
  onChange: (images: ProductImageItem[]) => void;
  onValidationError: (message: string | undefined) => void;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export function ProductImageUpload({
  images,
  error,
  onChange,
  onValidationError,
}: ProductImageUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const processFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;

    const validFiles: File[] = [];
    for (const file of Array.from(fileList)) {
      if (!ACCEPTED_TYPES.has(file.type)) {
        onValidationError(
          `Unsupported format "${file.name}". Use JPG, PNG, WebP, or AVIF images.`
        );
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        onValidationError(`"${file.name}" exceeds the 10 MB file size limit.`);
        return;
      }
      validFiles.push(file);
    }

    onValidationError(undefined);

    const added: ProductImageItem[] = [];
    for (const file of validFiles) {
      try {
        const url = await readFileAsDataUrl(file);
        added.push({
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          url,
          name: file.name,
          isPrimary: false,
        });
      } catch {
        onValidationError(`Could not load preview for "${file.name}".`);
        return;
      }
    }

    const merged = [...images, ...added];
    if (merged.length > 0 && !merged.some((img) => img.isPrimary)) {
      merged[0] = { ...merged[0], isPrimary: true };
    }
    onChange(merged);
  };

  const handleSetPrimary = (id: string) => {
    onChange(
      images.map((img) => ({
        ...img,
        isPrimary: img.id === id,
      }))
    );
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= images.length) return;
    const reordered = [...images];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);
    onChange(reordered);
  };

  const handleRemove = (id: string) => {
    const remaining = images.filter((img) => img.id !== id);
    if (remaining.length > 0 && !remaining.some((img) => img.isPrimary)) {
      remaining[0] = { ...remaining[0], isPrimary: true };
    }
    onChange(remaining);
  };

  return (
    <section
      aria-labelledby="section-product-images"
      className="rounded-xl border border-[#E0E0E0] bg-white p-5"
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h3 id="section-product-images" className="text-[15px] font-semibold text-[#171717]">
            Product Images
          </h3>
          <p className="mt-0.5 text-[12px] text-[#888888]">
            Upload multiple studio photos (JPG, PNG, WebP, AVIF), reorder gallery, and set primary cover
          </p>
        </div>
        <span className="text-[12px] font-medium tabular-nums text-[#888888]">
          {images.length} {images.length === 1 ? 'image' : 'images'}
        </span>
      </div>

      {/* Dropzone */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setIsDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void processFiles(e.dataTransfer.files);
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-7 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2799E8] ${
          isDragging
            ? 'border-[#2799E8] bg-[#E8F4FC]/60'
            : 'border-[#E0E0E0] bg-[#F0F1F5]/45 hover:border-[#2799E8]/70 hover:bg-[#E8F4FC]/30'
        }`}
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#2799E8] shadow-sm">
          <UploadCloud className="h-5 w-5" />
        </div>
        <p className="mt-2.5 text-[13px] font-medium text-[#171717]">
          Drag and drop product images here
        </p>
        <p className="mt-0.5 text-[12px] text-[#888888]">
          or{' '}
          <span className="font-medium text-[#2799E8] underline underline-offset-2">
            browse files
          </span>{' '}
          from your computer (up to 10 MB each)
        </p>

        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/avif"
          onChange={(e) => {
            void processFiles(e.target.files);
            e.target.value = '';
          }}
          className="hidden"
        />
      </div>

      {error && <p className="mt-2 text-[12px] font-medium text-[#C24141]">{error}</p>}

      {/* Previews Grid with Reordering */}
      {images.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {images.map((image, index) => (
            <div
              key={image.id}
              className={`group relative overflow-hidden rounded-xl border bg-[#F5F5F5] ${
                image.isPrimary ? 'border-[#2799E8] ring-2 ring-[#2799E8]/20' : 'border-[#E0E0E0]'
              }`}
            >
              <div className="aspect-square w-full overflow-hidden">
                <img
                  src={image.url}
                  alt={image.name}
                  className="h-full w-full object-cover"
                />
              </div>

              {image.isPrimary ? (
                <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-[#2799E8] px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm">
                  <Star className="h-2.5 w-2.5 fill-current" />
                  Primary
                </span>
              ) : (
                <span className="absolute left-2 top-2 rounded-full bg-[#171717]/65 px-2 py-0.5 text-[10px] font-medium tabular-nums text-white">
                  #{index + 1}
                </span>
              )}

              {/* Actions & Reordering Bar */}
              <div className="flex items-center justify-between gap-1 border-t border-[#E0E0E0] bg-white px-2 py-1.5">
                {image.isPrimary ? (
                  <span className="truncate text-[11px] font-medium text-[#2799E8]">Cover</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSetPrimary(image.id)}
                    className="inline-flex items-center gap-1 truncate text-[11px] font-medium text-[#171717] hover:text-[#2799E8]"
                  >
                    <ImagePlus className="h-3 w-3 shrink-0" />
                    Primary
                  </button>
                )}

                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => handleMove(index, -1)}
                    aria-label={`Move ${image.name} earlier`}
                    title="Move left"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#888888] transition-colors hover:bg-[#F0F1F5] hover:text-[#171717] disabled:opacity-30"
                  >
                    <ArrowLeft className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={index === images.length - 1}
                    onClick={() => handleMove(index, 1)}
                    aria-label={`Move ${image.name} later`}
                    title="Move right"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#888888] transition-colors hover:bg-[#F0F1F5] hover:text-[#171717] disabled:opacity-30"
                  >
                    <ArrowRight className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(image.id)}
                    aria-label={`Remove ${image.name}`}
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#888888] transition-colors hover:bg-[#E66B6B]/12 hover:text-[#C24141]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
