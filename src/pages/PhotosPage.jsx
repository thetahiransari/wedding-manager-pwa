import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PHOTO_EVENT_TAGS } from '../config/constants';
import { formatShortDate, getDriveThumbnailUrl } from '../lib/logic';
import { EmptyState, StatusBadge } from '../components/ui/Badges';
import Modal from '../components/ui/Modal';
import ConfirmModal from '../components/ui/ConfirmModal';

function compressImageToFile(file, maxWidth = 1600, quality = 0.84) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve(file);
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(file);
      img.onload = () => {
        const scale = Math.min(1, maxWidth / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        canvas.toBlob(
          (blob) => {
            if (!blob) return resolve(file);
            const cleanName = (file.name || `photo-${Date.now()}.jpg`).replace(/\.[^.]+$/, '') + '.jpg';
            resolve(new File([blob], cleanName, { type: 'image/jpeg' }));
          },
          'image/jpeg',
          quality
        );
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function PhotosPage({ guestMode = false, onBack = null }) {
  const { user, data, cloudMeta, canEdit, uploadPhotos, deleteRow, notify } = useApp();
  const [tagFilter, setTagFilter] = useState('All');
  const [uploaderName, setUploaderName] = useState(user?.Name || '');
  const [eventTag, setEventTag] = useState('Baraat');
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const galleryInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  const photos = data.Photos_Log || [];
  const filtered = useMemo(() => {
    if (tagFilter === 'All') return photos;
    return photos.filter((p) => p.Event_Tag === tagFilter);
  }, [photos, tagFilter]);

  const handleFiles = async (fileList) => {
    if (!fileList || !fileList.length) return;
    const files = Array.from(fileList);
    setUploading(true);
    try {
      const compressed = await Promise.all(files.map((f) => compressImageToFile(f)));
      await uploadPhotos(compressed, {
        uploaderName: uploaderName.trim() || user?.Name || 'Guest',
        eventTag,
      });
    } catch (err) {
      notify(err.message || 'Upload failed.', 'error');
    } finally {
      setUploading(false);
      if (galleryInputRef.current) galleryInputRef.current.value = '';
      if (cameraInputRef.current) cameraInputRef.current.value = '';
    }
  };

  const previewIndex = preview ? filtered.findIndex((p) => p.Photo_ID === preview.Photo_ID) : -1;
  const goPrev = () => {
    if (previewIndex > 0) setPreview(filtered[previewIndex - 1]);
  };
  const goNext = () => {
    if (previewIndex >= 0 && previewIndex < filtered.length - 1) setPreview(filtered[previewIndex + 1]);
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deleteRow('Photos_Log', deleting.Photo_ID, 'Photo entry removed from sheet log.');
      setDeleting(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={guestMode ? 'min-h-screen bg-ivory p-4 sm:p-6 max-w-3xl mx-auto space-y-5' : 'space-y-4'}>
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          {guestMode && onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 text-xs font-semibold text-burgundy-700 mb-2 hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Login
            </button>
          )}
          <h1 className="font-serif text-2xl font-bold text-stone-900">Cloud Photo Hub</h1>
          <p className="text-xs sm:text-sm text-stone-500">
            {cloudMeta?.mediaMode === 'gcs'
              ? 'Direct multi-photo upload to Google Cloud Storage (compressed for mobile speed).'
              : 'Direct multi-photo upload with automatic compression & event tags.'}
          </p>
        </div>
      </div>

      {/* Upload Box */}
      <div className="bg-white rounded-2xl border border-sand-200 p-4 sm:p-5 shadow-soft space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Your Name</label>
            <input
              type="text"
              value={uploaderName}
              onChange={(e) => setUploaderName(e.target.value)}
              placeholder="e.g., Imran / Cousin Name"
              className="w-full px-3.5 py-2.5 rounded-xl border border-sand-200 focus:outline-none focus:ring-2 focus:ring-burgundy-200"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Event Tag</label>
            <div className="grid grid-cols-3 gap-1.5">
              {PHOTO_EVENT_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setEventTag(tag)}
                  className={`py-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                    eventTag === tag
                      ? 'bg-burgundy-700 text-white border-burgundy-700'
                      : 'bg-sand-50 text-stone-700 border-sand-200 hover:bg-sand-100'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        </div>

        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={uploading}
            onClick={() => cameraInputRef.current?.click()}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-burgundy-700 text-white font-semibold text-sm hover:bg-burgundy-800 disabled:opacity-60 shadow-sm transition-colors"
          >
            <Camera className="w-4 h-4" />
            {uploading ? 'Uploading…' : 'Take Photo'}
          </button>
          <button
            type="button"
            disabled={uploading}
            onClick={() => galleryInputRef.current?.click()}
            className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gold-50 border border-gold-200 text-gold-700 font-semibold text-sm hover:bg-gold-100 disabled:opacity-60 transition-colors"
          >
            <Upload className="w-4 h-4" />
            {uploading ? 'Uploading…' : 'Upload Gallery'}
          </button>
        </div>
      </div>

      {/* Gallery Filters & Grid */}
      {!guestMode && (
        <>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {['All', ...PHOTO_EVENT_TAGS].map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setTagFilter(tag)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border whitespace-nowrap transition-colors ${
                  tagFilter === tag
                    ? 'bg-stone-900 text-white border-stone-900'
                    : 'bg-white text-stone-700 border-sand-200 hover:bg-sand-100'
                }`}
              >
                {tag} ({tag === 'All' ? photos.length : photos.filter((p) => p.Event_Tag === tag).length})
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={ImageIcon}
              title="No photos uploaded yet"
              description="Capture a moment with Take Photo or upload from your gallery above."
            />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {filtered.map((p) => {
                const thumb = getDriveThumbnailUrl(p.Drive_URL);
                return (
                  <div
                    key={p.Photo_ID}
                    className="group bg-white rounded-2xl border border-sand-200 overflow-hidden shadow-soft flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => setPreview(p)}
                      className="relative aspect-square bg-sand-100 overflow-hidden"
                    >
                      <img
                        src={thumb}
                        alt={p.File_Name}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-900/70 text-white backdrop-blur-sm">
                        {p.Event_Tag}
                      </span>
                    </button>
                    <div className="p-2.5 flex-1 flex flex-col justify-between gap-1.5">
                      <div>
                        <div className="text-xs font-semibold text-stone-900 truncate">{p.Uploader_Name}</div>
                        <div className="text-[10px] text-stone-400 truncate">
                          {formatShortDate(p.Uploaded_At)}
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-1 border-t border-sand-100">
                        <a
                          href={p.Drive_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-burgundy-700 hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Open
                        </a>
                        {user?.Role === 'Admin' && canEdit && (
                          <button
                            type="button"
                            onClick={() => setDeleting(p)}
                            className="p-1 rounded text-red-500 hover:bg-red-50"
                            title="Remove log entry"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Lightbox Preview with Next/Prev */}
      <Modal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        title={preview?.File_Name || 'Photo Preview'}
        subtitle={preview ? `By ${preview.Uploader_Name} · ${preview.Event_Tag}` : ''}
        maxWidth="max-w-2xl"
      >
        {preview && (
          <div className="space-y-3">
            <div className="relative">
              <img
                src={getDriveThumbnailUrl(preview.Drive_URL)}
                alt={preview.File_Name}
                className="w-full max-h-[65vh] object-contain rounded-2xl bg-stone-950"
              />
              {previewIndex > 0 && (
                <button
                  type="button"
                  onClick={goPrev}
                  className="absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/85 text-stone-900 shadow hover:bg-white"
                  aria-label="Previous photo"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}
              {previewIndex >= 0 && previewIndex < filtered.length - 1 && (
                <button
                  type="button"
                  onClick={goNext}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/85 text-stone-900 shadow hover:bg-white"
                  aria-label="Next photo"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <StatusBadge value={preview.Event_Tag} />
                <span className="text-xs text-stone-400">
                  {previewIndex + 1} / {filtered.length}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={preview.Drive_URL}
                  download={preview.File_Name}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-burgundy-700 text-white hover:bg-burgundy-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  Open / Download
                </a>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        busy={busy}
        title="Remove Photo Log Entry"
        message={`Remove "${deleting?.File_Name}" from Photos_Log sheet? (The file in Google Drive stays safe unless removed in Drive.)`}
      />
    </div>
  );
}
