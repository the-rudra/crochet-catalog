import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Lock,
  Eye,
  EyeOff,
  Plus,
  LogOut,
  ExternalLink,
  ArrowLeft,
  Upload,
  Sparkles,
  Trash2,
  Pencil,
  Check,
  X,
  Star,
  Clock,
  Images,
  ChevronDown,
  Loader2,
  Palette,
  AlertCircle,
  Tag,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { SHOP_CONFIG, PALETTE, CATEGORIES } from './App';
import { supabase, isSupabaseConfigured } from './lib/supabase';

const PRODUCT_CATEGORIES = CATEGORIES.filter((c) => c !== 'All' && c !== 'Featured');

const LEAD_TIME_PRESETS = [
  '1–2 days',
  '2–3 days',
  '3–5 days',
  '5–7 days',
  '7–10 days',
];

const STARTER_PASTEL_COLORS = [
  { name: 'Blush Pink', hex: '#F7C5C8' },
  { name: 'Rose Clay', hex: '#D98A9C' },
  { name: 'Soft Lavender', hex: '#CDB8DF' },
  { name: 'Butter Yellow', hex: '#F4D58D' },
  { name: 'Cream', hex: '#F5EFE0' },
  { name: 'Sage Green', hex: '#8FB093' },
  { name: 'Baby Blue', hex: '#B8D4EA' },
  { name: 'Peach Blush', hex: '#F7C5BA' },
  { name: 'Mint Pastel', hex: '#BFE3D0' },
  { name: 'Cocoa Brown', hex: '#6B4226' },
];

const MAX_UPLOAD_DIMENSION = 1600;
const UPLOAD_JPEG_QUALITY = 0.85;
const MAX_FILES_PER_BATCH = 4;

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

function generateUniqueSlug(title, existingItems) {
  const base = slugify(title) || `crochet-item-${Date.now()}`;
  const used = new Set(existingItems.map((item) => item.id));
  if (!used.has(base)) return base;
  let counter = 2;
  while (used.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

function formatPriceInr(price) {
  if (price === null || price === undefined || price === '') return null;
  const num = Number(price);
  if (!Number.isFinite(num) || num <= 0) return null;
  return `₹${num.toLocaleString('en-IN')}`;
}

async function compressImageToDataUrl(file) {
  let source = null;
  let width = 0;
  let height = 0;
  let cleanup = () => {};

  try {
    if (typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(file, {
          imageOrientation: 'from-image',
        });
        source = bitmap;
        width = bitmap.width;
        height = bitmap.height;
        cleanup = () => bitmap.close?.();
      } catch {
        // Fallback below for browsers that reject imageOrientation option or format
      }
    }

    if (!source) {
      const objectUrl = URL.createObjectURL(file);
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error(`Could not read "${file.name}"`));
        el.src = objectUrl;
      });
      source = img;
      width = img.naturalWidth || img.width;
      height = img.naturalHeight || img.height;
      cleanup = () => URL.revokeObjectURL(objectUrl);
    }

    const scale = Math.min(1, MAX_UPLOAD_DIMENSION / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FAF0EB';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(source, 0, 0, targetW, targetH);

    return canvas.toDataURL('image/jpeg', UPLOAD_JPEG_QUALITY);
  } finally {
    cleanup();
  }
}

function applyAiMetadataToForm(prev, aiMetadata, validCategories) {
  if (!aiMetadata || typeof aiMetadata !== 'object') return prev;

  const next = { ...prev };
  if (typeof aiMetadata.title === 'string' && aiMetadata.title.trim()) {
    next.title = aiMetadata.title.trim();
  }
  if (typeof aiMetadata.category === 'string' && aiMetadata.category.trim()) {
    const rawCat = aiMetadata.category.trim().toLowerCase();
    const matchedCategory = validCategories.find(
      (cat) => cat.trim().toLowerCase() === rawCat
    );
    if (matchedCategory) {
      next.category = matchedCategory;
    }
  }
  if (typeof aiMetadata.description === 'string' && aiMetadata.description.trim()) {
    next.description = aiMetadata.description.trim();
  }
  const rawLeadTime =
    typeof aiMetadata.leadTime === 'string' && aiMetadata.leadTime.trim()
      ? aiMetadata.leadTime.trim()
      : typeof aiMetadata.lead_time === 'string' && aiMetadata.lead_time.trim()
        ? aiMetadata.lead_time.trim()
        : '';
  if (rawLeadTime) {
    next.lead_time = rawLeadTime;
  }
  if (Array.isArray(aiMetadata.colors)) {
    const validColors = aiMetadata.colors
      .filter(
        (c) =>
          c &&
          typeof c.name === 'string' &&
          c.name.trim() &&
          typeof c.hex === 'string' &&
          c.hex.trim()
      )
      .map((c) => {
        const rawHex = c.hex.trim().replace(/^#/, '');
        return {
          name: c.name.trim(),
          hex: `#${rawHex.toUpperCase()}`,
        };
      })
      .filter((c) => /^#[0-9A-F]{6}$/.test(c.hex));
    if (validColors.length > 0) {
      next.colors = validColors;
    }
  }

  return next;
}

function emptyFormState() {
  return {
    id: '',
    title: '',
    category: PRODUCT_CATEGORIES[0] || 'Bags & Pouches',
    description: '',
    price: '',
    lead_time: '3–5 days',
    images: [],
    colors: [],
    customizable: true,
    featured: false,
    is_visible: true,
    sort_order: 0,
  };
}

function ToggleSwitch({ checked, onChange, label, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked);
      }}
      className="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 touch-manipulation disabled:opacity-50"
      style={{
        backgroundColor: checked ? PALETTE.berryRose : '#E5D5DA',
      }}
    >
      <span
        className="inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200"
        style={{
          transform: checked ? 'translateX(24px)' : 'translateX(4px)',
        }}
      />
    </button>
  );
}

export default function AdminPanel() {
  const [session, setSession] = useState(null);
  const [authChecking, setAuthChecking] = useState(isSupabaseConfigured && Boolean(supabase));

  // Login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Catalog & view state
  const [items, setItems] = useState([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [view, setView] = useState('dashboard'); // 'dashboard' | 'editor'
  const [editingItemId, setEditingItemId] = useState(null); // null when adding new
  const [form, setForm] = useState(emptyFormState);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Upload & AI state
  const [uploading, setUploading] = useState(false);
  const [analyzingAI, setAnalyzingAI] = useState(false);
  const [uploadMessage, setUploadMessage] = useState('');
  const [aiNotice, setAiNotice] = useState('');
  const [aiErrorBanner, setAiErrorBanner] = useState('');
  const primaryFileInputRef = useRef(null);
  const addMoreFileInputRef = useRef(null);

  // Yarn colors editor state
  const [colorDropdownOpen, setColorDropdownOpen] = useState(false);
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#F2A6B8');

  // Categories manager state
  const [categoryRows, setCategoryRows] = useState([]);
  const [categoriesTableReady, setCategoriesTableReady] = useState(true);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [editingCategoryName, setEditingCategoryName] = useState('');
  const [savingCategoryId, setSavingCategoryId] = useState(null);

  // Featured items ordering state
  const [featuredOrderOpen, setFeaturedOrderOpen] = useState(true);
  const [savingFeaturedOrder, setSavingFeaturedOrder] = useState(false);

  // Delete confirmation & toast
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = (message, tone = 'success') => {
    setToast({ message, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  };

  // Load Pastel Boutique Google Fonts & tab title
  useEffect(() => {
    document.title = `Admin — ${SHOP_CONFIG.brandName}`;
    const existing = document.querySelector('link[data-pastel-fonts="true"]');
    let link = existing;
    if (!link) {
      link = document.createElement('link');
      link.href =
        'https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700&family=Pacifico&family=Quicksand:wght@500;600;700&display=swap';
      link.rel = 'stylesheet';
      link.dataset.pastelFonts = 'true';
      document.head.appendChild(link);
    }
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Auth session bootstrap + listener
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data?.session || null);
      setAuthChecking(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession || null);
      if (!nextSession) {
        setItems([]);
        setCategoryRows([]);
      }
    });

    return () => {
      active = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  const fetchItems = async () => {
    if (!supabase) return;
    setLoadingItems(true);
    try {
      const { data, error } = await supabase
        .from('catalog_items')
        .select('*')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false });

      if (error) {
        showToast(`Could not load catalog: ${error.message}`, 'error');
        return;
      }
      setItems(Array.isArray(data) ? data : []);
    } finally {
      setLoadingItems(false);
    }
  };

  const userId = session?.user?.id || null;

  useEffect(() => {
    if (!userId || !supabase) return;
    let cancelled = false;

    async function load() {
      setLoadingItems(true);
      try {
        const [{ data, error }, { data: catData, error: catError }] = await Promise.all([
          supabase
            .from('catalog_items')
            .select('*')
            .order('sort_order', { ascending: true })
            .order('created_at', { ascending: false }),
          supabase
            .from('categories')
            .select('*')
            .order('sort_order', { ascending: true })
            .order('created_at', { ascending: true }),
        ]);

        if (cancelled) return;
        if (error) {
          showToast(`Could not load catalog: ${error.message}`, 'error');
        } else {
          setItems(Array.isArray(data) ? data : []);
        }

        if (catError) {
          setCategoriesTableReady(false);
          setCategoryRows([]);
        } else {
          setCategoriesTableReady(true);
          setCategoryRows(Array.isArray(catData) ? catData : []);
        }
      } finally {
        if (!cancelled) setLoadingItems(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Dynamic category list (Supabase rows if table exists, otherwise fallback + any item categories)
  const effectiveCategories = useMemo(() => {
    if (categoriesTableReady && categoryRows.length > 0) {
      return categoryRows;
    }
    const seen = new Set();
    const list = [];
    for (const name of PRODUCT_CATEGORIES) {
      seen.add(name.toLowerCase());
      list.push({ id: slugify(name), name, is_visible: true, sort_order: list.length });
    }
    for (const item of items) {
      const name = item.category?.trim();
      if (name && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        list.push({ id: slugify(name), name, is_visible: true, sort_order: list.length });
      }
    }
    return list;
  }, [categoriesTableReady, categoryRows, items]);

  const activeCategoryNames = useMemo(
    () => effectiveCategories.map((c) => c.name),
    [effectiveCategories]
  );

  const itemCountByCategory = useMemo(() => {
    const counts = new Map();
    for (const item of items) {
      const key = item.category || '';
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return counts;
  }, [items]);

  const featuredItems = useMemo(
    () =>
      items
        .filter((item) => Boolean(item.featured))
        .sort((a, b) => {
          const orderDiff = (a.sort_order ?? 0) - (b.sort_order ?? 0);
          if (orderDiff !== 0) return orderDiff;
          return String(b.created_at || '').localeCompare(String(a.created_at || ''));
        }),
    [items]
  );

  const handleMoveFeaturedItem = async (index, direction) => {
    if (!supabase || savingFeaturedOrder) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= featuredItems.length) return;

    const reorderedFeatured = [...featuredItems];
    const [moved] = reorderedFeatured.splice(index, 1);
    reorderedFeatured.splice(targetIndex, 0, moved);

    const nonFeaturedItems = items
      .filter((item) => !item.featured)
      .sort((a, b) => {
        const orderDiff = (a.sort_order ?? 0) - (b.sort_order ?? 0);
        if (orderDiff !== 0) return orderDiff;
        return String(b.created_at || '').localeCompare(String(a.created_at || ''));
      });

    const combined = [...reorderedFeatured, ...nonFeaturedItems];
    const orderById = new Map();
    const updates = [];

    combined.forEach((row, newOrder) => {
      orderById.set(row.id, newOrder);
      if ((row.sort_order ?? 0) !== newOrder) {
        updates.push({ id: row.id, sort_order: newOrder });
      }
    });

    if (updates.length === 0) return;

    const previousItems = items;
    setItems(combined.map((row) => ({ ...row, sort_order: orderById.get(row.id) })));
    setSavingFeaturedOrder(true);

    try {
      const results = await Promise.all(
        updates.map(({ id, sort_order }) =>
          supabase.from('catalog_items').update({ sort_order }).eq('id', id)
        )
      );
      const firstError = results.find((res) => res.error)?.error;
      if (firstError) {
        setItems(previousItems);
        showToast(`Could not save featured order: ${firstError.message}`, 'error');
        return;
      }
      showToast('Featured order saved!');
    } catch (err) {
      setItems(previousItems);
      showToast(`Could not save featured order: ${err.message}`, 'error');
    } finally {
      setSavingFeaturedOrder(false);
    }
  };

  // Unique yarn colors across the whole catalog + starter pastel palette
  const availableYarnColors = useMemo(() => {
    const map = new Map();
    for (const item of items) {
      if (!Array.isArray(item.colors)) continue;
      for (const c of item.colors) {
        if (!c?.name || !c?.hex) continue;
        const key = c.name.trim().toLowerCase();
        if (!map.has(key)) {
          map.set(key, { name: c.name.trim(), hex: c.hex.trim() });
        }
      }
    }
    for (const c of STARTER_PASTEL_COLORS) {
      const key = c.name.trim().toLowerCase();
      if (!map.has(key)) {
        map.set(key, c);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [items]);

  const handleSignIn = async (e) => {
    e.preventDefault();
    if (!supabase) return;
    setLoginError('');
    setLoggingIn(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setLoginError(error.message || 'Sign in failed. Please check your email and password.');
        return;
      }
      setPassword('');
    } catch (err) {
      setLoginError(err.message || 'Sign in failed. Please try again.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setView('dashboard');
    setEditingItemId(null);
    setForm(emptyFormState());
  };

  const openAddNew = () => {
    const minSort = items.reduce(
      (min, item) => (typeof item.sort_order === 'number' && item.sort_order < min ? item.sort_order : min),
      0
    );
    setEditingItemId(null);
    setForm({
      ...emptyFormState(),
      category: activeCategoryNames[0] || PRODUCT_CATEGORIES[0],
      sort_order: items.length > 0 ? minSort - 1 : 0,
    });
    setFormError('');
    setAiNotice('');
    setAiErrorBanner('');
    setColorDropdownOpen(false);
    setNewColorName('');
    setView('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openEditItem = (item) => {
    setEditingItemId(item.id);
    setForm({
      id: item.id,
      title: item.title || '',
      category: activeCategoryNames.includes(item.category)
        ? item.category
        : item.category || activeCategoryNames[0] || PRODUCT_CATEGORIES[0],
      description: item.description || '',
      price: item.price !== null && item.price !== undefined ? String(item.price) : '',
      lead_time: item.lead_time || '3–5 days',
      images: Array.isArray(item.images) ? [...item.images] : [],
      colors: Array.isArray(item.colors) ? item.colors.map((c) => ({ ...c })) : [],
      customizable: item.customizable ?? true,
      featured: item.featured ?? false,
      is_visible: item.is_visible ?? true,
      sort_order: typeof item.sort_order === 'number' ? item.sort_order : 0,
    });
    setFormError('');
    setAiNotice('');
    setAiErrorBanner('');
    setColorDropdownOpen(false);
    setNewColorName('');
    setView('editor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const backToDashboard = () => {
    setView('dashboard');
    setEditingItemId(null);
    setFormError('');
    setAiNotice('');
    setAiErrorBanner('');
    setColorDropdownOpen(false);
  };

  const handleToggleVisibility = async (item) => {
    if (!supabase) return;
    const nextVisible = !item.is_visible;
    setItems((prev) =>
      prev.map((row) => (row.id === item.id ? { ...row, is_visible: nextVisible } : row))
    );

    const { error } = await supabase
      .from('catalog_items')
      .update({ is_visible: nextVisible })
      .eq('id', item.id);

    if (error) {
      setItems((prev) =>
        prev.map((row) => (row.id === item.id ? { ...row, is_visible: !nextVisible } : row))
      );
      showToast(`Could not update visibility: ${error.message}`, 'error');
      return;
    }

    showToast(nextVisible ? `"${item.title}" is now visible` : `"${item.title}" is now hidden`);
  };

  const handleConfirmDelete = async () => {
    if (!supabase || !deleteTarget) return;
    setDeleting(true);
    try {
      const { error } = await supabase
        .from('catalog_items')
        .delete()
        .eq('id', deleteTarget.id);

      if (error) {
        showToast(`Could not delete item: ${error.message}`, 'error');
        return;
      }

      setItems((prev) => prev.filter((row) => row.id !== deleteTarget.id));
      showToast(`Deleted "${deleteTarget.title}"`);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handlePhotoUpload = async (fileList, { analyzeWithAI }) => {
    const selectedFiles = Array.from(fileList || []).filter((f) =>
      f.type ? f.type.startsWith('image/') : true
    );
    if (selectedFiles.length === 0) return;

    const isDetailsEmpty = !form.title.trim() && !form.description.trim();
    const shouldAnalyzeWithAI = Boolean(analyzeWithAI || !editingItemId || isDetailsEmpty);
    const runAiOnFirstBatch =
      Boolean(analyzeWithAI) ||
      isDetailsEmpty ||
      (!editingItemId && form.images.length === 0);

    setFormError('');
    setAiNotice('');
    setAiErrorBanner('');
    setUploading(true);
    setUploadMessage(
      runAiOnFirstBatch
        ? 'Enhancing photos & writing item details...'
        : selectedFiles.length > 1
          ? `Enhancing ${selectedFiles.length} photos...`
          : 'Enhancing photo...'
    );

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;
      if (!accessToken) {
        throw new Error('Your session expired. Please sign in again.');
      }

      const allUploadedUrls = [];
      let aiMetadata = null;
      let aiError = null;

      // Batch uploads so multi-photo selections always stay comfortably under Vercel's 4.5MB limit
      for (let offset = 0; offset < selectedFiles.length; offset += MAX_FILES_PER_BATCH) {
        const chunk = selectedFiles.slice(offset, offset + MAX_FILES_PER_BATCH);
        const compressedFiles = [];

        for (const file of chunk) {
          const dataUrl = await compressImageToDataUrl(file);
          compressedFiles.push({
            dataUrl,
            filename: file.name || 'crochet-photo.jpg',
          });
        }

        const shouldAnalyzeChunk = shouldAnalyzeWithAI && runAiOnFirstBatch && offset === 0;
        const response = await fetch('/api/process-photo', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            files: compressedFiles,
            analyzeWithAI: shouldAnalyzeChunk,
            existingColors: availableYarnColors,
            categories: activeCategoryNames,
          }),
        });

        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(payload.error || `Upload failed (${response.status})`);
        }

        if (Array.isArray(payload.images)) {
          allUploadedUrls.push(...payload.images);
        }
        if (shouldAnalyzeChunk) {
          aiMetadata = payload.metadata || null;
          aiError = payload.aiError || payload.aiWarning || null;
        }
      }

      setForm((prev) => {
        const withImages = {
          ...prev,
          images: [...prev.images, ...allUploadedUrls],
        };
        if (runAiOnFirstBatch && aiMetadata) {
          return applyAiMetadataToForm(withImages, aiMetadata, activeCategoryNames);
        }
        return withImages;
      });

      if (runAiOnFirstBatch && aiMetadata) {
        setAiNotice('Details auto-filled from your photo! Feel free to tweak anything before saving.');
      } else if (runAiOnFirstBatch && aiError) {
        setAiErrorBanner(aiError);
        showToast(aiError, 'error');
      } else if (runAiOnFirstBatch) {
        const fallbackMsg = 'AI did not return item details. Please try the Auto-Fill button or fill them in manually.';
        setAiErrorBanner(fallbackMsg);
        showToast(fallbackMsg, 'error');
      } else {
        showToast(
          allUploadedUrls.length > 1
            ? `Added ${allUploadedUrls.length} photos!`
            : 'Photo added!'
        );
      }
    } catch (err) {
      setFormError(err.message || 'Could not upload photo(s). Please try again.');
    } finally {
      setUploading(false);
      setUploadMessage('');
      if (primaryFileInputRef.current) primaryFileInputRef.current.value = '';
      if (addMoreFileInputRef.current) addMoreFileInputRef.current.value = '';
    }
  };

  const handleManualAiAutofill = async () => {
    const coverImageUrl = form.images[0];
    if (!coverImageUrl || !supabase || uploading || analyzingAI) return;

    setFormError('');
    setAiNotice('');
    setAiErrorBanner('');
    setAnalyzingAI(true);

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;
      if (!accessToken) {
        throw new Error('Your session expired. Please sign in again.');
      }

      const response = await fetch('/api/process-photo', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          imageUrl: coverImageUrl,
          analyzeWithAI: true,
          existingColors: availableYarnColors,
          categories: activeCategoryNames,
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || `AI auto-fill failed (${response.status})`);
      }

      const aiMetadata = payload.metadata || null;
      const aiError = payload.aiError || payload.aiWarning || null;

      if (aiMetadata) {
        setForm((prev) => applyAiMetadataToForm(prev, aiMetadata, activeCategoryNames));
        setAiNotice('Details auto-filled from your cover photo! Feel free to tweak anything before saving.');
        showToast('Details auto-filled with AI!');
      } else {
        const message =
          aiError || 'AI did not return item details. Please try again or fill them in manually.';
        setAiErrorBanner(message);
        showToast(message, 'error');
      }
    } catch (err) {
      const message = err.message || 'Could not auto-fill details with AI.';
      setAiErrorBanner(message);
      showToast(message, 'error');
    } finally {
      setAnalyzingAI(false);
    }
  };

  const handleSetCoverPhoto = (index) => {
    if (index <= 0) return;
    setForm((prev) => {
      const nextImages = [...prev.images];
      const [chosen] = nextImages.splice(index, 1);
      nextImages.unshift(chosen);
      return { ...prev, images: nextImages };
    });
  };

  const handleRemovePhoto = (index) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
  };

  const isColorSelected = (name) =>
    form.colors.some((c) => c.name.trim().toLowerCase() === name.trim().toLowerCase());

  const handleToggleExistingColor = (color) => {
    setForm((prev) => {
      const exists = prev.colors.some(
        (c) => c.name.trim().toLowerCase() === color.name.trim().toLowerCase()
      );
      if (exists) {
        return {
          ...prev,
          colors: prev.colors.filter(
            (c) => c.name.trim().toLowerCase() !== color.name.trim().toLowerCase()
          ),
        };
      }
      return {
        ...prev,
        colors: [...prev.colors, { name: color.name, hex: color.hex }],
      };
    });
  };

  const handleAddCustomColor = () => {
    const trimmed = newColorName.trim();
    if (!trimmed) return;
    if (isColorSelected(trimmed)) {
      setNewColorName('');
      return;
    }
    setForm((prev) => ({
      ...prev,
      colors: [...prev.colors, { name: trimmed, hex: newColorHex.toUpperCase() }],
    }));
    setNewColorName('');
  };

  const handleRemoveColor = (name) => {
    setForm((prev) => ({
      ...prev,
      colors: prev.colors.filter((c) => c.name !== name),
    }));
  };

  // ============================================================================
  // CATEGORY MANAGEMENT HANDLERS
  // ============================================================================
  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!supabase || !categoriesTableReady) return;
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;

    const duplicate = effectiveCategories.some(
      (c) => c.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      showToast(`"${trimmed}" already exists`, 'error');
      return;
    }

    const baseId = slugify(trimmed) || `category-${Date.now()}`;
    const usedIds = new Set(categoryRows.map((c) => c.id));
    let id = baseId;
    let suffix = 2;
    while (usedIds.has(id)) {
      id = `${baseId}-${suffix}`;
      suffix += 1;
    }

    const maxSort = categoryRows.reduce(
      (max, c) => (typeof c.sort_order === 'number' && c.sort_order > max ? c.sort_order : max),
      -1
    );

    setAddingCategory(true);
    try {
      const { data, error } = await supabase
        .from('categories')
        .insert({
          id,
          name: trimmed,
          sort_order: maxSort + 1,
          is_visible: true,
        })
        .select('*')
        .single();

      if (error) {
        showToast(`Could not add category: ${error.message}`, 'error');
        return;
      }

      setCategoryRows((prev) => [...prev, data]);
      setNewCategoryName('');
      showToast(`Added "${trimmed}"!`);
    } finally {
      setAddingCategory(false);
    }
  };

  const handleToggleCategoryVisibility = async (cat) => {
    if (!supabase || !categoriesTableReady) return;
    const nextVisible = !cat.is_visible;

    setCategoryRows((prev) =>
      prev.map((row) => (row.id === cat.id ? { ...row, is_visible: nextVisible } : row))
    );

    const { error } = await supabase
      .from('categories')
      .update({ is_visible: nextVisible })
      .eq('id', cat.id);

    if (error) {
      setCategoryRows((prev) =>
        prev.map((row) => (row.id === cat.id ? { ...row, is_visible: !nextVisible } : row))
      );
      showToast(`Could not update category: ${error.message}`, 'error');
      return;
    }

    showToast(nextVisible ? `"${cat.name}" tab is now visible` : `"${cat.name}" tab is now hidden`);
  };

  const handleStartEditCategory = (cat) => {
    setEditingCategoryId(cat.id);
    setEditingCategoryName(cat.name);
  };

  const handleSaveCategoryRename = async (cat) => {
    if (!supabase || !categoriesTableReady) return;
    const trimmed = editingCategoryName.trim();
    if (!trimmed) return;
    if (trimmed === cat.name) {
      setEditingCategoryId(null);
      setEditingCategoryName('');
      return;
    }

    const duplicate = categoryRows.some(
      (c) => c.id !== cat.id && c.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      showToast(`"${trimmed}" already exists`, 'error');
      return;
    }

    setSavingCategoryId(cat.id);
    try {
      const { error: catError } = await supabase
        .from('categories')
        .update({ name: trimmed })
        .eq('id', cat.id);

      if (catError) {
        showToast(`Could not rename category: ${catError.message}`, 'error');
        return;
      }

      // Keep existing items linked to the renamed category
      const oldName = cat.name;
      const hasLinkedItems = items.some((item) => item.category === oldName);
      if (hasLinkedItems) {
        const { error: itemsError } = await supabase
          .from('catalog_items')
          .update({ category: trimmed })
          .eq('category', oldName);

        if (itemsError) {
          showToast(`Renamed tab, but could not update items: ${itemsError.message}`, 'error');
        } else {
          setItems((prev) =>
            prev.map((item) =>
              item.category === oldName ? { ...item, category: trimmed } : item
            )
          );
        }
      }

      setCategoryRows((prev) =>
        prev.map((row) => (row.id === cat.id ? { ...row, name: trimmed } : row))
      );
      setEditingCategoryId(null);
      setEditingCategoryName('');
      showToast(`Renamed to "${trimmed}"!`);
    } finally {
      setSavingCategoryId(null);
    }
  };

  const handleDeleteCategory = async (cat) => {
    if (!supabase || !categoriesTableReady) return;
    const count = itemCountByCategory.get(cat.name) || 0;
    if (count > 0) {
      showToast(
        `Move or edit the ${count} ${count === 1 ? 'item' : 'items'} in "${cat.name}" before deleting it.`,
        'error'
      );
      return;
    }

    setSavingCategoryId(cat.id);
    try {
      const { error } = await supabase
        .from('categories')
        .delete()
        .eq('id', cat.id);

      if (error) {
        showToast(`Could not delete category: ${error.message}`, 'error');
        return;
      }

      setCategoryRows((prev) => prev.filter((row) => row.id !== cat.id));
      showToast(`Deleted "${cat.name}"`);
    } finally {
      setSavingCategoryId(null);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!supabase) return;
    setFormError('');

    const trimmedTitle = form.title.trim();
    if (!trimmedTitle) {
      setFormError('Please enter a name for this crochet item.');
      return;
    }
    if (form.images.length === 0) {
      setFormError('Please upload at least one photo before saving.');
      return;
    }

    let parsedPrice = null;
    if (form.price.trim() !== '') {
      const num = Number(form.price);
      if (!Number.isFinite(num) || num <= 0) {
        setFormError('Price must be a positive number (or leave blank to hide it).');
        return;
      }
      parsedPrice = Math.round(num);
    }

    const itemId = editingItemId || generateUniqueSlug(trimmedTitle, items);

    const payload = {
      id: itemId,
      title: trimmedTitle,
      category: form.category,
      images: form.images,
      description: form.description.trim(),
      price: parsedPrice,
      lead_time: form.lead_time.trim() || '3–5 days',
      colors: form.colors,
      customizable: Boolean(form.customizable),
      featured: Boolean(form.featured),
      is_visible: Boolean(form.is_visible),
      sort_order: typeof form.sort_order === 'number' ? form.sort_order : 0,
    };

    setSaving(true);
    try {
      const { error } = await supabase
        .from('catalog_items')
        .upsert(payload, { onConflict: 'id' });

      if (error) {
        setFormError(`Could not save: ${error.message}`);
        return;
      }

      await fetchItems();
      showToast('Saved & Live!');
      backToDashboard();
    } finally {
      setSaving(false);
    }
  };

  const visibleCount = items.filter((item) => item.is_visible).length;
  const hiddenCount = items.length - visibleCount;

  // ============================================================================
  // SHARED WRAPPER / MISSING ENV NOTICE
  // ============================================================================
  if (!isSupabaseConfigured) {
    return (
      <div
        className="min-h-screen flex items-center justify-center p-5"
        style={{
          backgroundColor: PALETTE.bgMain,
          color: PALETTE.textPrimary,
          fontFamily: PALETTE.bodyFont,
        }}
      >
        <div
          className="max-w-md w-full rounded-3xl p-7 text-center shadow-lg"
          style={{
            backgroundColor: PALETTE.bgCard,
            border: `1.5px solid ${PALETTE.border}`,
          }}
        >
          <div
            className="w-12 h-12 rounded-2xl mx-auto mb-4 flex items-center justify-center"
            style={{ backgroundColor: PALETTE.lavender, color: PALETTE.berryRose }}
          >
            <AlertCircle className="w-6 h-6" />
          </div>
          <h1
            className="text-xl font-bold"
            style={{ fontFamily: PALETTE.headingFont }}
          >
            Supabase Not Connected
          </h1>
          <p className="mt-2 text-sm leading-relaxed" style={{ color: PALETTE.textMuted }}>
            Add <code className="font-semibold">VITE_SUPABASE_URL</code> and{' '}
            <code className="font-semibold">VITE_SUPABASE_ANON_KEY</code> to your environment to use the admin panel.
          </p>
          <a
            href="/"
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold text-white"
            style={{ backgroundColor: PALETTE.berryRose }}
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Storefront
          </a>
        </div>
      </div>
    );
  }

  // ============================================================================
  // INITIAL AUTH CHECK
  // ============================================================================
  if (authChecking) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center gap-3"
        style={{
          backgroundColor: PALETTE.bgMain,
          color: PALETTE.textMuted,
          fontFamily: PALETTE.bodyFont,
        }}
      >
        <Loader2 className="w-7 h-7 animate-spin" style={{ color: PALETTE.berryRose }} />
        <span className="text-sm font-semibold">Opening shop admin...</span>
      </div>
    );
  }

  // ============================================================================
  // LOGIN SCREEN
  // ============================================================================
  if (!session) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center px-4 py-10"
        style={{
          background: `radial-gradient(circle at top right, ${PALETTE.lavender} 0%, ${PALETTE.bgMain} 48%, ${PALETTE.bgSurface} 100%)`,
          color: PALETTE.textPrimary,
          fontFamily: PALETTE.bodyFont,
        }}
      >
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 280, damping: 24 }}
          className="w-full max-w-md rounded-[2rem] p-7 sm:p-9 shadow-xl relative"
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.92)',
            border: `1.5px solid ${PALETTE.border}`,
            boxShadow: '0 20px 44px -18px rgba(184, 99, 119, 0.25)',
          }}
        >
          <div className="text-center mb-7">
            <div
              className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center shadow-sm"
              style={{ backgroundColor: PALETTE.lavender, color: PALETTE.berryRose }}
            >
              <Lock className="w-6 h-6" />
            </div>
            <h1
              className="text-3xl leading-relaxed"
              style={{
                fontFamily: "'Pacifico', cursive",
                color: PALETTE.berryRose,
              }}
            >
              {SHOP_CONFIG.brandName}
            </h1>
            <p className="text-sm font-semibold mt-0.5" style={{ color: PALETTE.textMuted }}>
              Shop Owner Sign In
            </p>
          </div>

          <form onSubmit={handleSignIn} className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-xs font-bold uppercase tracking-wider mb-1.5"
                style={{ color: PALETTE.textPrimary }}
              >
                Email
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-4 py-3.5 rounded-2xl text-base outline-none transition-colors"
                style={{
                  backgroundColor: PALETTE.bgMain,
                  border: `1.5px solid ${PALETTE.border}`,
                  color: PALETTE.textPrimary,
                }}
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-bold uppercase tracking-wider mb-1.5"
                style={{ color: PALETTE.textPrimary }}
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full px-4 py-3.5 pr-12 rounded-2xl text-base outline-none transition-colors"
                  style={{
                    backgroundColor: PALETTE.bgMain,
                    border: `1.5px solid ${PALETTE.border}`,
                    color: PALETTE.textPrimary,
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full flex items-center justify-center touch-manipulation"
                  style={{ color: PALETTE.textMuted }}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {loginError && (
              <div
                className="px-4 py-3 rounded-2xl text-sm font-semibold flex items-start gap-2"
                style={{ backgroundColor: '#FDECEE', color: '#A33349' }}
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full py-3.5 rounded-full text-base font-bold text-white shadow-md transition-transform active:scale-[0.98] disabled:opacity-70 inline-flex items-center justify-center gap-2 touch-manipulation mt-2"
              style={{ backgroundColor: PALETTE.berryRose }}
            >
              {loggingIn && <Loader2 className="w-4 h-4 animate-spin" />}
              {loggingIn ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 text-center">
            <a
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-semibold transition-opacity hover:opacity-80"
              style={{ color: PALETTE.textMuted }}
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Live Shop
            </a>
          </div>
        </motion.div>
      </div>
    );
  }

  // ============================================================================
  // AUTHENTICATED ADMIN WORKSPACE
  // ============================================================================
  return (
    <div
      className="min-h-screen pb-16"
      style={{
        background: `linear-gradient(180deg, ${PALETTE.bgMain} 0%, ${PALETTE.bgSurface} 100%)`,
        color: PALETTE.textPrimary,
        fontFamily: PALETTE.bodyFont,
      }}
    >
      {/* Sticky Pastel Admin Header */}
      <header
        className="sticky top-0 z-30 backdrop-blur-lg border-b"
        style={{
          backgroundColor: 'rgba(255, 245, 247, 0.88)',
          borderColor: PALETTE.border,
        }}
      >
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1
              className="text-lg sm:text-xl font-bold truncate"
              style={{ fontFamily: PALETTE.headingFont, color: PALETTE.textPrimary }}
            >
              {SHOP_CONFIG.brandName}
            </h1>
            <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: PALETTE.roseClay }}>
              Shop Admin
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href="/"
              className="px-3.5 py-2 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 touch-manipulation transition-opacity hover:opacity-85"
              style={{
                backgroundColor: PALETTE.lavender,
                color: PALETTE.textPrimary,
              }}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>View Live Site</span>
            </a>

            <button
              type="button"
              onClick={handleSignOut}
              className="px-3.5 py-2 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 touch-manipulation border transition-colors hover:bg-white"
              style={{
                borderColor: PALETTE.border,
                color: PALETTE.textMuted,
                backgroundColor: 'rgba(255,255,255,0.75)',
              }}
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-5 sm:pt-7">
        {/* Toast Notification */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: -16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.96 }}
              className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-full shadow-lg text-sm font-bold inline-flex items-center gap-2 max-w-[90vw]"
              style={{
                backgroundColor: toast.tone === 'error' ? '#A33349' : PALETTE.berryRose,
                color: '#FFFFFF',
              }}
            >
              {toast.tone === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0" />
              ) : (
                <Check className="w-4 h-4 shrink-0" />
              )}
              <span className="truncate">{toast.message}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ====================================================================
            VIEW 1: CATALOG LIST DASHBOARD
            ==================================================================== */}
        {view === 'dashboard' && (
          <div className="space-y-5">
            {/* Prominent Add Button */}
            <button
              type="button"
              onClick={openAddNew}
              className="w-full py-4 px-6 rounded-full text-base sm:text-lg font-bold text-white shadow-md inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.985] touch-manipulation"
              style={{ backgroundColor: PALETTE.berryRose }}
            >
              <Plus className="w-5 h-5" strokeWidth={2.6} />
              Add New Crochet Item
            </button>

            {/* Quick Summary Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2 text-xs font-bold">
                <span
                  className="px-3 py-1 rounded-full"
                  style={{ backgroundColor: '#FFFFFF', color: PALETTE.textPrimary, border: `1px solid ${PALETTE.border}` }}
                >
                  {items.length} total
                </span>
                <span
                  className="px-3 py-1 rounded-full"
                  style={{ backgroundColor: '#E9F6EC', color: '#276738' }}
                >
                  {visibleCount} visible
                </span>
                {hiddenCount > 0 && (
                  <span
                    className="px-3 py-1 rounded-full"
                    style={{ backgroundColor: PALETTE.lavender, color: PALETTE.textMuted }}
                  >
                    {hiddenCount} hidden
                  </span>
                )}
              </div>
              <span className="text-xs font-semibold" style={{ color: PALETTE.textMuted }}>
                Tap Edit or toggle visibility anytime
              </span>
            </div>

            {loadingItems ? (
              <div className="py-16 flex flex-col items-center gap-3" style={{ color: PALETTE.textMuted }}>
                <Loader2 className="w-7 h-7 animate-spin" style={{ color: PALETTE.berryRose }} />
                <p className="text-sm font-semibold">Loading your crochet items...</p>
              </div>
            ) : items.length === 0 ? (
              <div
                className="rounded-3xl p-10 text-center"
                style={{ backgroundColor: '#FFFFFF', border: `1.5px solid ${PALETTE.border}` }}
              >
                <Sparkles className="w-8 h-8 mx-auto mb-3" style={{ color: PALETTE.roseClay }} />
                <h2 className="text-lg font-bold" style={{ fontFamily: PALETTE.headingFont }}>
                  No items yet
                </h2>
                <p className="text-sm mt-1" style={{ color: PALETTE.textMuted }}>
                  Tap “+ Add New Crochet Item” above to upload your first photo!
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {items.map((item) => {
                  const thumb = Array.isArray(item.images) ? item.images[0] : null;
                  const photoCount = Array.isArray(item.images) ? item.images.length : 0;
                  const priceLabel = formatPriceInr(item.price);

                  return (
                    <div
                      key={item.id}
                      className="rounded-3xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3.5 shadow-sm transition-opacity"
                      style={{
                        backgroundColor: item.is_visible ? '#FFFFFF' : 'rgba(255,255,255,0.68)',
                        border: `1.5px solid ${PALETTE.border}`,
                        opacity: item.is_visible ? 1 : 0.85,
                      }}
                    >
                      <div className="flex items-start gap-3.5 flex-1 min-w-0">
                        {/* Thumbnail */}
                        <div
                          className="relative w-20 h-24 rounded-2xl overflow-hidden shrink-0 flex items-center justify-center"
                          style={{ backgroundColor: PALETTE.bgSurface }}
                        >
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={item.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Images className="w-6 h-6" style={{ color: PALETTE.roseClay }} />
                          )}
                          {photoCount > 1 && (
                            <span
                              className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold"
                              style={{
                                backgroundColor: 'rgba(255,255,255,0.9)',
                                color: PALETTE.textPrimary,
                              }}
                            >
                              {photoCount}
                            </span>
                          )}
                        </div>

                        {/* Item Meta */}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
                              style={{ backgroundColor: PALETTE.lavender, color: PALETTE.berryRose }}
                            >
                              {item.category}
                            </span>
                            {item.featured && (
                              <span
                                className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full inline-flex items-center gap-0.5"
                                style={{ backgroundColor: '#FFF5DA', color: '#996D12' }}
                              >
                                <Star className="w-2.5 h-2.5" fill="currentColor" />
                                Featured
                              </span>
                            )}
                          </div>

                          <h3
                            className="text-base sm:text-lg font-bold leading-snug break-words"
                            style={{ fontFamily: PALETTE.headingFont, color: PALETTE.textPrimary }}
                          >
                            {item.title}
                          </h3>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold">
                            {priceLabel ? (
                              <span style={{ color: PALETTE.berryRose }}>{priceLabel}</span>
                            ) : (
                              <span className="italic font-normal" style={{ color: PALETTE.textMuted }}>
                                No price set
                              </span>
                            )}
                            <span
                              className="inline-flex items-center gap-1"
                              style={{ color: PALETTE.textMuted }}
                            >
                              <Clock className="w-3 h-3" />
                              {item.lead_time || '3–5 days'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Controls Row */}
                      <div
                        className="flex items-center justify-between sm:justify-end gap-2.5 pt-2.5 sm:pt-0 border-t sm:border-t-0 shrink-0"
                        style={{ borderColor: PALETTE.border }}
                      >
                        <div className="flex items-center gap-2 mr-1">
                          <span
                            className="text-xs font-bold"
                            style={{
                              color: item.is_visible ? '#276738' : PALETTE.textMuted,
                            }}
                          >
                            {item.is_visible ? 'Visible' : 'Hidden'}
                          </span>
                          <ToggleSwitch
                            checked={Boolean(item.is_visible)}
                            onChange={() => handleToggleVisibility(item)}
                            label={`Toggle visibility for ${item.title}`}
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => openEditItem(item)}
                          className="px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 touch-manipulation transition-transform active:scale-95"
                          style={{
                            backgroundColor: PALETTE.lavender,
                            color: PALETTE.textPrimary,
                          }}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          aria-label={`Delete ${item.title}`}
                          className="px-3 py-2.5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 touch-manipulation transition-transform active:scale-95"
                          style={{
                            backgroundColor: '#FDECEE',
                            color: '#A33349',
                          }}
                        >
                          <Trash2 className="w-4 h-4" />
                          <span className="hidden sm:inline">Delete</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Collapsible Manage Categories Section (very bottom of dashboard) */}
            <section
              className="mt-8 rounded-3xl overflow-hidden shadow-sm"
              style={{
                backgroundColor: '#FFFFFF',
                border: `1.5px solid ${PALETTE.border}`,
              }}
            >
              <button
                type="button"
                onClick={() => setCategoriesOpen((prev) => !prev)}
                className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left touch-manipulation transition-colors hover:bg-[#FFF9FA]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: PALETTE.lavender, color: PALETTE.berryRose }}
                  >
                    <Tag className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3
                      className="text-base font-bold truncate"
                      style={{ fontFamily: PALETTE.headingFont, color: PALETTE.textPrimary }}
                    >
                      Manage Categories
                    </h3>
                    <p className="text-xs truncate" style={{ color: PALETTE.textMuted }}>
                      Add, rename, or hide shop filter tabs
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className="px-2.5 py-1 rounded-full text-[11px] font-bold"
                    style={{ backgroundColor: PALETTE.bgMain, color: PALETTE.berryRose, border: `1px solid ${PALETTE.border}` }}
                  >
                    {effectiveCategories.length}
                  </span>
                  <ChevronDown
                    className="w-4 h-4 transition-transform duration-200"
                    style={{
                      color: PALETTE.textMuted,
                      transform: categoriesOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    }}
                  />
                </div>
              </button>

              <AnimatePresence initial={false}>
                {categoriesOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22, ease: 'easeInOut' }}
                    className="overflow-hidden"
                  >
                    <div
                      className="px-5 pb-5 pt-3 border-t space-y-3"
                      style={{ borderColor: PALETTE.border }}
                    >
                      {!categoriesTableReady && (
                        <div
                          className="px-4 py-3 rounded-2xl text-xs font-semibold flex items-start gap-2 leading-relaxed"
                          style={{ backgroundColor: PALETTE.lavender, color: PALETTE.textPrimary }}
                        >
                          <AlertCircle
                            className="w-4 h-4 shrink-0 mt-0.5"
                            style={{ color: PALETTE.berryRose }}
                          />
                          <span>
                            Create the <code>public.categories</code> table in Supabase (SQL snippet provided) to save, rename, or hide categories live on the website.
                          </span>
                        </div>
                      )}

                      {/* Existing Category Rows */}
                      <div className="space-y-2">
                        {effectiveCategories.map((cat) => {
                          const isEditing = editingCategoryId === cat.id;
                          const itemCount = itemCountByCategory.get(cat.name) || 0;
                          const isBusy = savingCategoryId === cat.id;

                          return (
                            <div
                              key={cat.id}
                              className="p-3 rounded-2xl flex flex-col sm:flex-row sm:items-center gap-2.5"
                              style={{
                                backgroundColor: PALETTE.bgMain,
                                border: `1px solid ${PALETTE.border}`,
                              }}
                            >
                              {isEditing ? (
                                <div className="flex items-center gap-2 flex-1 min-w-0">
                                  <input
                                    type="text"
                                    value={editingCategoryName}
                                    onChange={(e) => setEditingCategoryName(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleSaveCategoryRename(cat);
                                      } else if (e.key === 'Escape') {
                                        setEditingCategoryId(null);
                                        setEditingCategoryName('');
                                      }
                                    }}
                                    autoFocus
                                    className="flex-1 min-w-0 px-3 py-2 rounded-xl text-sm font-semibold outline-none bg-white"
                                    style={{
                                      border: `1.5px solid ${PALETTE.berryRose}`,
                                      color: PALETTE.textPrimary,
                                    }}
                                  />
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleSaveCategoryRename(cat)}
                                    className="px-3 py-2 rounded-xl text-xs font-bold text-white shrink-0 touch-manipulation disabled:opacity-60"
                                    style={{ backgroundColor: PALETTE.berryRose }}
                                  >
                                    {isBusy ? 'Saving...' : 'Save'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingCategoryId(null);
                                      setEditingCategoryName('');
                                    }}
                                    aria-label="Cancel rename"
                                    className="p-2 rounded-xl shrink-0 touch-manipulation bg-white"
                                    style={{ color: PALETTE.textMuted }}
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>
                              ) : (
                                <>
                                  <div className="flex items-center gap-2 flex-1 min-w-0">
                                    <span
                                      className="text-sm font-bold truncate"
                                      style={{ color: PALETTE.textPrimary }}
                                    >
                                      {cat.name}
                                    </span>
                                    <span
                                      className="text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                                      style={{ backgroundColor: '#FFFFFF', color: PALETTE.textMuted }}
                                    >
                                      {itemCount} {itemCount === 1 ? 'item' : 'items'}
                                    </span>
                                  </div>

                                  <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                                    <div className="flex items-center gap-1.5 mr-1">
                                      <span
                                        className="text-[11px] font-bold"
                                        style={{
                                          color: cat.is_visible ? '#276738' : PALETTE.textMuted,
                                        }}
                                      >
                                        {cat.is_visible ? 'Shown' : 'Hidden'}
                                      </span>
                                      <ToggleSwitch
                                        checked={Boolean(cat.is_visible)}
                                        disabled={!categoriesTableReady || isBusy}
                                        onChange={() => handleToggleCategoryVisibility(cat)}
                                        label={`Toggle visibility for category ${cat.name}`}
                                      />
                                    </div>

                                    <button
                                      type="button"
                                      disabled={!categoriesTableReady || isBusy}
                                      onClick={() => handleStartEditCategory(cat)}
                                      className="px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1 touch-manipulation disabled:opacity-45"
                                      style={{
                                        backgroundColor: PALETTE.lavender,
                                        color: PALETTE.textPrimary,
                                      }}
                                    >
                                      <Pencil className="w-3 h-3" />
                                      Edit
                                    </button>

                                    <button
                                      type="button"
                                      disabled={!categoriesTableReady || isBusy}
                                      onClick={() => handleDeleteCategory(cat)}
                                      aria-label={`Delete category ${cat.name}`}
                                      className="p-1.5 rounded-full inline-flex items-center justify-center touch-manipulation disabled:opacity-45"
                                      style={{
                                        backgroundColor: '#FDECEE',
                                        color: '#A33349',
                                      }}
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Add New Category Mini-Form */}
                      <form
                        onSubmit={handleAddCategory}
                        className="pt-3 border-t flex items-center gap-2"
                        style={{ borderColor: PALETTE.border }}
                      >
                        <input
                          type="text"
                          disabled={!categoriesTableReady || addingCategory}
                          value={newCategoryName}
                          onChange={(e) => setNewCategoryName(e.target.value)}
                          placeholder="New category name (e.g. Keychains)"
                          className="flex-1 min-w-0 px-3.5 py-2.5 rounded-2xl text-base outline-none disabled:opacity-55"
                          style={{
                            backgroundColor: PALETTE.bgMain,
                            border: `1.5px solid ${PALETTE.border}`,
                            color: PALETTE.textPrimary,
                          }}
                        />
                        <button
                          type="submit"
                          disabled={!categoriesTableReady || addingCategory || !newCategoryName.trim()}
                          className="px-4 py-2.5 rounded-2xl text-sm font-bold text-white shrink-0 inline-flex items-center gap-1.5 touch-manipulation disabled:opacity-50"
                          style={{ backgroundColor: PALETTE.berryRose }}
                        >
                          {addingCategory ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Plus className="w-4 h-4" />
                          )}
                          Add
                        </button>
                      </form>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>

            {/* Collapsible Featured Items Ordering Section (very bottom of dashboard) */}
            <section
              className="rounded-3xl overflow-hidden shadow-sm"
              style={{
                backgroundColor: '#FFFFFF',
                border: `1.5px solid ${PALETTE.border}`,
              }}
            >
              <button
                type="button"
                onClick={() => setFeaturedOrderOpen((prev) => !prev)}
                className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left touch-manipulation transition-colors hover:bg-[#FFF9FA]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: '#FFF5DA', color: '#996D12' }}
                  >
                    <Star className="w-4 h-4" fill="currentColor" />
                  </div>
                  <div className="min-w-0">
                    <h3
                      className="text-base font-bold truncate"
                      style={{ fontFamily: PALETTE.headingFont, color: PALETTE.textPrimary }}
                    >
                      Featured Items Order
                    </h3>
                    <p className="text-xs truncate" style={{ color: PALETTE.textMuted }}>
                      Move featured pieces up or down to set how they appear first on the shop
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {savingFeaturedOrder && (
                    <Loader2 className="w-4 h-4 animate-spin" style={{ color: PALETTE.berryRose }} />
                  )}
                  <span
                    className="px-2.5 py-1 rounded-full text-[11px] font-bold"
                    style={{ backgroundColor: '#FFF5DA', color: '#996D12' }}
                  >
                    {featuredItems.length}
                  </span>
                  <ChevronDown
                    className="w-4 h-4 transition-transform duration-200"
                    style={{
                      color: PALETTE.textMuted,
                      transform: featuredOrderOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    }}
                  />
                </div>
              </button>

              <AnimatePresence initial={false}>
                {featuredOrderOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22, ease: 'easeInOut' }}
                    className="overflow-hidden"
                  >
                    <div
                      className="px-5 pb-5 pt-3 border-t space-y-2.5"
                      style={{ borderColor: PALETTE.border }}
                    >
                      {featuredItems.length === 0 ? (
                        <div
                          className="px-4 py-6 rounded-2xl text-center text-xs sm:text-sm"
                          style={{ backgroundColor: PALETTE.bgMain, color: PALETTE.textMuted }}
                        >
                          No featured items yet — toggle <strong>Featured</strong> on any item to arrange it here.
                        </div>
                      ) : (
                        featuredItems.map((item, idx) => {
                          const thumb = Array.isArray(item.images) ? item.images[0] : null;
                          const isFirst = idx === 0;
                          const isLast = idx === featuredItems.length - 1;

                          return (
                            <div
                              key={item.id}
                              className="p-2.5 sm:p-3 rounded-2xl flex items-center gap-3"
                              style={{
                                backgroundColor: PALETTE.bgMain,
                                border: `1px solid ${PALETTE.border}`,
                                opacity: item.is_visible ? 1 : 0.72,
                              }}
                            >
                              <span
                                className="w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0"
                                style={{ backgroundColor: '#FFF5DA', color: '#996D12' }}
                              >
                                {idx + 1}
                              </span>

                              <div
                                className="w-11 h-14 rounded-xl overflow-hidden shrink-0 flex items-center justify-center"
                                style={{ backgroundColor: PALETTE.bgSurface }}
                              >
                                {thumb ? (
                                  <img
                                    src={thumb}
                                    alt={item.title}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <Images className="w-4 h-4" style={{ color: PALETTE.roseClay }} />
                                )}
                              </div>

                              <div className="min-w-0 flex-1">
                                <p
                                  className="text-sm font-bold truncate"
                                  style={{ fontFamily: PALETTE.headingFont, color: PALETTE.textPrimary }}
                                >
                                  {item.title}
                                </p>
                                <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                  <span
                                    className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                                    style={{ backgroundColor: PALETTE.lavender, color: PALETTE.berryRose }}
                                  >
                                    {item.category}
                                  </span>
                                  {!item.is_visible && (
                                    <span
                                      className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                                      style={{ backgroundColor: '#FFFFFF', color: PALETTE.textMuted }}
                                    >
                                      Hidden
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={isFirst || savingFeaturedOrder}
                                  onClick={() => handleMoveFeaturedItem(idx, -1)}
                                  aria-label={`Move ${item.title} up`}
                                  title="Move up"
                                  className="w-9 h-9 rounded-full flex items-center justify-center touch-manipulation transition-transform active:scale-95 disabled:opacity-35"
                                  style={{
                                    backgroundColor: '#FFFFFF',
                                    color: PALETTE.berryRose,
                                    border: `1.5px solid ${PALETTE.border}`,
                                  }}
                                >
                                  <ArrowUp className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isLast || savingFeaturedOrder}
                                  onClick={() => handleMoveFeaturedItem(idx, 1)}
                                  aria-label={`Move ${item.title} down`}
                                  title="Move down"
                                  className="w-9 h-9 rounded-full flex items-center justify-center touch-manipulation transition-transform active:scale-95 disabled:opacity-35"
                                  style={{
                                    backgroundColor: '#FFFFFF',
                                    color: PALETTE.berryRose,
                                    border: `1.5px solid ${PALETTE.border}`,
                                  }}
                                >
                                  <ArrowDown className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          </div>
        )}

        {/* ====================================================================
            VIEW 2: ADD / EDIT ITEM SCREEN
            ==================================================================== */}
        {view === 'editor' && (
          <form onSubmit={handleSave} className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={backToDashboard}
                className="px-4 py-2 rounded-full text-sm font-bold inline-flex items-center gap-1.5 touch-manipulation"
                style={{
                  backgroundColor: '#FFFFFF',
                  color: PALETTE.textPrimary,
                  border: `1.5px solid ${PALETTE.border}`,
                }}
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>

              <h2
                className="text-lg sm:text-xl font-bold truncate"
                style={{ fontFamily: PALETTE.headingFont, color: PALETTE.textPrimary }}
              >
                {editingItemId ? 'Edit Crochet Item' : 'Add New Crochet Item'}
              </h2>
            </div>

            {/* Magic Multi-Photo Upload Card */}
            <section
              className="rounded-3xl p-5 sm:p-6 space-y-4 shadow-sm"
              style={{ backgroundColor: '#FFFFFF', border: `1.5px solid ${PALETTE.border}` }}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3
                    className="text-base font-bold"
                    style={{ fontFamily: PALETTE.headingFont, color: PALETTE.textPrimary }}
                  >
                    Photos
                  </h3>
                  <p className="text-xs" style={{ color: PALETTE.textMuted }}>
                    Select 1 or multiple photos for this item. First photo is the cover!
                  </p>
                </div>
                {form.images.length > 0 && (
                  <span
                    className="px-3 py-1 rounded-full text-xs font-bold shrink-0"
                    style={{ backgroundColor: PALETTE.lavender, color: PALETTE.berryRose }}
                  >
                    {form.images.length} {form.images.length === 1 ? 'photo' : 'photos'}
                  </span>
                )}
              </div>

              {/* Hidden file inputs */}
              <input
                ref={primaryFileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) =>
                  handlePhotoUpload(e.target.files, {
                    analyzeWithAI:
                      !editingItemId || (!form.title.trim() && !form.description.trim()),
                  })
                }
              />
              <input
                ref={addMoreFileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) =>
                  handlePhotoUpload(e.target.files, {
                    analyzeWithAI: !form.title.trim() && !form.description.trim(),
                  })
                }
              />

              {/* Big Upload Area (shown prominently when no photos yet) */}
              {form.images.length === 0 ? (
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => primaryFileInputRef.current?.click()}
                  className="w-full rounded-3xl border-2 border-dashed p-8 sm:p-10 flex flex-col items-center justify-center text-center gap-3 transition-colors active:scale-[0.99] touch-manipulation disabled:opacity-75"
                  style={{
                    borderColor: PALETTE.roseClay,
                    backgroundColor: PALETTE.bgMain,
                  }}
                >
                  {uploading ? (
                    <>
                      <div
                        className="w-14 h-14 rounded-2xl flex items-center justify-center"
                        style={{ backgroundColor: PALETTE.lavender, color: PALETTE.berryRose }}
                      >
                        <Loader2 className="w-7 h-7 animate-spin" />
                      </div>
                      <p className="text-base font-bold" style={{ color: PALETTE.berryRose }}>
                        {uploadMessage || 'Enhancing photos & writing item details...'}
                      </p>
                      <p className="text-xs" style={{ color: PALETTE.textMuted }}>
                        This usually takes just a few seconds!
                      </p>
                    </>
                  ) : (
                    <>
                      <div
                        className="w-14 h-14 rounded-2xl flex items-center justify-center shadow-sm"
                        style={{ backgroundColor: '#FFFFFF', color: PALETTE.berryRose }}
                      >
                        <Upload className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-base font-bold" style={{ color: PALETTE.textPrimary }}>
                          Tap to Upload Photo(s)
                        </p>
                        <p className="text-xs mt-1 leading-relaxed" style={{ color: PALETTE.textMuted }}>
                          {editingItemId
                            ? 'Choose from Camera or Gallery'
                            : 'Camera or Gallery — we’ll brighten the photos & auto-fill the details!'}
                        </p>
                      </div>
                      {!editingItemId && (
                        <span
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold"
                          style={{ backgroundColor: PALETTE.lavender, color: PALETTE.berryRose }}
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          Magic AI Auto-Fill Enabled
                        </span>
                      )}
                    </>
                  )}
                </button>
              ) : (
                <div className="space-y-3">
                  {/* Photo Manager Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {form.images.map((url, idx) => {
                      const isCover = idx === 0;
                      return (
                        <div
                          key={`${url}-${idx}`}
                          className="rounded-2xl overflow-hidden flex flex-col"
                          style={{
                            border: `1.5px solid ${isCover ? PALETTE.berryRose : PALETTE.border}`,
                            backgroundColor: PALETTE.bgMain,
                          }}
                        >
                          <div className="relative aspect-[4/5] w-full overflow-hidden">
                            <img
                              src={url}
                              alt={`Photo ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                            {isCover && (
                              <span
                                className="absolute top-2 left-2 px-2.5 py-1 rounded-full text-[10px] font-bold text-white inline-flex items-center gap-1 shadow-sm"
                                style={{ backgroundColor: PALETTE.berryRose }}
                              >
                                <Star className="w-2.5 h-2.5" fill="currentColor" />
                                Cover
                              </span>
                            )}
                          </div>

                          <div className="p-2 flex items-center justify-between gap-1.5 bg-white">
                            {isCover ? (
                              <span
                                className="text-[11px] font-bold px-2 py-1"
                                style={{ color: PALETTE.berryRose }}
                              >
                                Main photo
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleSetCoverPhoto(idx)}
                                className="px-2.5 py-1.5 rounded-full text-[11px] font-bold touch-manipulation"
                                style={{
                                  backgroundColor: PALETTE.lavender,
                                  color: PALETTE.textPrimary,
                                }}
                              >
                                Set as Cover
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleRemovePhoto(idx)}
                              aria-label={`Remove photo ${idx + 1}`}
                              className="px-2 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1 touch-manipulation"
                              style={{ backgroundColor: '#FDECEE', color: '#A33349' }}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Remove</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Action Buttons: Add More Photos & Manual AI Auto-Fill */}
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <button
                      type="button"
                      disabled={uploading || analyzingAI}
                      onClick={() => addMoreFileInputRef.current?.click()}
                      className="flex-1 py-3 px-4 rounded-2xl border-2 border-dashed text-sm font-bold inline-flex items-center justify-center gap-2 touch-manipulation disabled:opacity-65"
                      style={{
                        borderColor: PALETTE.border,
                        backgroundColor: PALETTE.bgMain,
                        color: PALETTE.berryRose,
                      }}
                    >
                      {uploading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          {uploadMessage || 'Adding photos...'}
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4" />
                          Add More Photos
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={uploading || analyzingAI}
                      onClick={handleManualAiAutofill}
                      className="sm:w-auto py-3 px-4 rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2 touch-manipulation transition-transform active:scale-[0.98] disabled:opacity-65"
                      style={{
                        backgroundColor: PALETTE.lavender,
                        color: PALETTE.berryRose,
                        border: `1.5px solid ${PALETTE.border}`,
                      }}
                    >
                      {analyzingAI ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Analyzing photo...
                        </>
                      ) : (
                        <span>✨ Auto-Fill Details with AI</span>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {aiErrorBanner && (
                <div
                  role="alert"
                  className="px-4 py-3 rounded-2xl text-xs sm:text-sm font-semibold flex items-start gap-2"
                  style={{
                    backgroundColor: '#FFF4E5',
                    color: '#8A4B08',
                    border: '1.5px solid #F6D09B',
                  }}
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: '#C26A0B' }} />
                  <span className="break-words">
                    AI auto-fill failed: {aiErrorBanner}
                  </span>
                </div>
              )}

              {aiNotice && (
                <div
                  className="px-4 py-3 rounded-2xl text-xs sm:text-sm font-semibold flex items-start gap-2"
                  style={{ backgroundColor: PALETTE.lavender, color: PALETTE.textPrimary }}
                >
                  <Sparkles className="w-4 h-4 shrink-0 mt-0.5" style={{ color: PALETTE.berryRose }} />
                  <span>{aiNotice}</span>
                </div>
              )}
            </section>

            {/* Core Item Details Card */}
            <section
              className="rounded-3xl p-5 sm:p-6 space-y-5 shadow-sm"
              style={{ backgroundColor: '#FFFFFF', border: `1.5px solid ${PALETTE.border}` }}
            >
              {/* Title */}
              <div>
                <label
                  htmlFor="item-title"
                  className="block text-xs font-bold uppercase tracking-wider mb-1.5"
                  style={{ color: PALETTE.textPrimary }}
                >
                  Name *
                </label>
                <input
                  id="item-title"
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g. Daisy Granny Square Tote"
                  className="w-full px-4 py-3 rounded-2xl text-base outline-none"
                  style={{
                    backgroundColor: PALETTE.bgMain,
                    border: `1.5px solid ${PALETTE.border}`,
                    color: PALETTE.textPrimary,
                  }}
                />
              </div>

              {/* Category */}
              <div>
                <label
                  htmlFor="item-category"
                  className="block text-xs font-bold uppercase tracking-wider mb-1.5"
                  style={{ color: PALETTE.textPrimary }}
                >
                  Category
                </label>
                <select
                  id="item-category"
                  value={form.category}
                  onChange={(e) => setForm((prev) => ({ ...prev, category: e.target.value }))}
                  className="w-full px-4 py-3 rounded-2xl text-base outline-none"
                  style={{
                    backgroundColor: PALETTE.bgMain,
                    border: `1.5px solid ${PALETTE.border}`,
                    color: PALETTE.textPrimary,
                  }}
                >
                  {activeCategoryNames.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {/* Description */}
              <div>
                <label
                  htmlFor="item-description"
                  className="block text-xs font-bold uppercase tracking-wider mb-1.5"
                  style={{ color: PALETTE.textPrimary }}
                >
                  Description
                </label>
                <textarea
                  id="item-description"
                  rows={4}
                  value={form.description}
                  onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Write a warm 2-sentence description of this handmade piece..."
                  className="w-full px-4 py-3 rounded-2xl text-base leading-relaxed outline-none resize-y"
                  style={{
                    backgroundColor: PALETTE.bgMain,
                    border: `1.5px solid ${PALETTE.border}`,
                    color: PALETTE.textPrimary,
                  }}
                />
              </div>

              {/* Optional Price in INR */}
              <div>
                <label
                  htmlFor="item-price"
                  className="block text-xs font-bold uppercase tracking-wider mb-1.5"
                  style={{ color: PALETTE.textPrimary }}
                >
                  Price in INR (₹)
                </label>
                <div className="relative">
                  <span
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-base font-bold"
                    style={{ color: PALETTE.berryRose }}
                  >
                    ₹
                  </span>
                  <input
                    id="item-price"
                    type="number"
                    min="1"
                    step="1"
                    inputMode="numeric"
                    value={form.price}
                    onChange={(e) => setForm((prev) => ({ ...prev, price: e.target.value }))}
                    placeholder="350"
                    className="w-full pl-9 pr-4 py-3 rounded-2xl text-base outline-none"
                    style={{
                      backgroundColor: PALETTE.bgMain,
                      border: `1.5px solid ${PALETTE.border}`,
                      color: PALETTE.textPrimary,
                    }}
                  />
                </div>
                <p className="mt-1.5 text-xs" style={{ color: PALETTE.textMuted }}>
                  Optional — leave blank to hide price on website
                </p>
              </div>

              {/* Days to Order (lead_time) */}
              <div>
                <label
                  htmlFor="item-lead-time"
                  className="block text-xs font-bold uppercase tracking-wider mb-2"
                  style={{ color: PALETTE.textPrimary }}
                >
                  Days to Order
                </label>
                <div className="flex flex-wrap gap-2 mb-2.5">
                  {LEAD_TIME_PRESETS.map((preset) => {
                    const active = form.lead_time.trim() === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, lead_time: preset }))}
                        className="px-3.5 py-2 rounded-full text-xs sm:text-sm font-bold transition-colors touch-manipulation"
                        style={{
                          backgroundColor: active ? PALETTE.berryRose : PALETTE.lavender,
                          color: active ? '#FFFFFF' : PALETTE.textPrimary,
                        }}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
                <input
                  id="item-lead-time"
                  type="text"
                  value={form.lead_time}
                  onChange={(e) => setForm((prev) => ({ ...prev, lead_time: e.target.value }))}
                  placeholder="Or type a custom timeline (e.g. 2 weeks)"
                  className="w-full px-4 py-3 rounded-2xl text-base outline-none"
                  style={{
                    backgroundColor: PALETTE.bgMain,
                    border: `1.5px solid ${PALETTE.border}`,
                    color: PALETTE.textPrimary,
                  }}
                />
              </div>
            </section>

            {/* Yarn Colors Editor Card */}
            <section
              className="rounded-3xl p-5 sm:p-6 space-y-4 shadow-sm"
              style={{ backgroundColor: '#FFFFFF', border: `1.5px solid ${PALETTE.border}` }}
            >
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4" style={{ color: PALETTE.berryRose }} />
                <h3
                  className="text-base font-bold"
                  style={{ fontFamily: PALETTE.headingFont, color: PALETTE.textPrimary }}
                >
                  Yarn Colors
                </h3>
              </div>

              {/* Selected Color Pills */}
              {form.colors.length === 0 ? (
                <p className="text-xs italic" style={{ color: PALETTE.textMuted }}>
                  No colors added yet — pick from existing yarn colors below or add a new one.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {form.colors.map((c) => (
                    <span
                      key={c.name}
                      className="inline-flex items-center gap-2 pl-2 pr-1.5 py-1.5 rounded-full text-xs sm:text-sm font-bold"
                      style={{
                        backgroundColor: PALETTE.bgMain,
                        border: `1.5px solid ${PALETTE.border}`,
                        color: PALETTE.textPrimary,
                      }}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{c.name}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveColor(c.name)}
                        aria-label={`Remove color ${c.name}`}
                        className="w-6 h-6 rounded-full flex items-center justify-center touch-manipulation hover:bg-white"
                        style={{ color: PALETTE.textMuted }}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {/* Existing Colors Dropdown with Swatch Dots */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setColorDropdownOpen((prev) => !prev)}
                  className="w-full px-4 py-3 rounded-2xl text-sm font-bold flex items-center justify-between touch-manipulation"
                  style={{
                    backgroundColor: PALETTE.lavender,
                    color: PALETTE.textPrimary,
                  }}
                >
                  <span>Pick from existing yarn colors</span>
                  <ChevronDown
                    className="w-4 h-4 transition-transform"
                    style={{
                      transform: colorDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                    }}
                  />
                </button>

                <AnimatePresence>
                  {colorDropdownOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      className="boutique-scroll mt-2 max-h-60 overflow-y-auto rounded-2xl p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5"
                      style={{
                        backgroundColor: PALETTE.bgMain,
                        border: `1.5px solid ${PALETTE.border}`,
                      }}
                    >
                      {availableYarnColors.map((c) => {
                        const selected = isColorSelected(c.name);
                        return (
                          <button
                            key={c.name}
                            type="button"
                            onClick={() => handleToggleExistingColor(c)}
                            className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left text-sm font-semibold transition-colors touch-manipulation"
                            style={{
                              backgroundColor: selected ? '#FFFFFF' : 'transparent',
                              border: `1px solid ${selected ? PALETTE.berryRose : 'transparent'}`,
                              color: PALETTE.textPrimary,
                            }}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                                style={{ backgroundColor: c.hex }}
                              />
                              <span className="truncate">{c.name}</span>
                            </span>
                            {selected && (
                              <Check className="w-4 h-4 shrink-0" style={{ color: PALETTE.berryRose }} />
                            )}
                          </button>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* + Add New Yarn Color Mini-Row */}
              <div
                className="pt-3 border-t space-y-2"
                style={{ borderColor: PALETTE.border }}
              >
                <span
                  className="block text-xs font-bold uppercase tracking-wider"
                  style={{ color: PALETTE.textMuted }}
                >
                  + Add New Yarn Color
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newColorName}
                    onChange={(e) => setNewColorName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomColor();
                      }
                    }}
                    placeholder="e.g. Dusty Rose"
                    className="flex-1 min-w-0 px-3.5 py-2.5 rounded-2xl text-base outline-none"
                    style={{
                      backgroundColor: PALETTE.bgMain,
                      border: `1.5px solid ${PALETTE.border}`,
                      color: PALETTE.textPrimary,
                    }}
                  />

                  <label
                    className="relative w-11 h-11 rounded-2xl overflow-hidden shrink-0 cursor-pointer border border-black/15 shadow-sm"
                    style={{ backgroundColor: newColorHex }}
                    title="Pick yarn shade"
                  >
                    <input
                      type="color"
                      value={newColorHex}
                      onChange={(e) => setNewColorHex(e.target.value)}
                      className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                      aria-label="Choose yarn color shade"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={handleAddCustomColor}
                    className="px-4 py-2.5 rounded-2xl text-sm font-bold text-white shrink-0 touch-manipulation"
                    style={{ backgroundColor: PALETTE.berryRose }}
                  >
                    Add
                  </button>
                </div>
              </div>
            </section>

            {/* Simple Toggles Card */}
            <section
              className="rounded-3xl p-5 sm:p-6 divide-y shadow-sm"
              style={{
                backgroundColor: '#FFFFFF',
                border: `1.5px solid ${PALETTE.border}`,
              }}
            >
              {[
                {
                  key: 'customizable',
                  title: 'Customizable Colors',
                  desc: 'Let shoppers type a custom color request',
                },
                {
                  key: 'featured',
                  title: 'Featured',
                  desc: 'Highlight as a special shop favorite',
                },
                {
                  key: 'is_visible',
                  title: 'Show on Website',
                  desc: 'Turn off to temporarily hide this item',
                },
              ].map((opt, i) => (
                <div
                  key={opt.key}
                  className={`flex items-center justify-between gap-4 ${
                    i === 0 ? 'pb-4' : i === 2 ? 'pt-4' : 'py-4'
                  }`}
                  style={{ borderColor: PALETTE.border }}
                >
                  <div>
                    <p className="text-sm font-bold" style={{ color: PALETTE.textPrimary }}>
                      {opt.title}
                    </p>
                    <p className="text-xs" style={{ color: PALETTE.textMuted }}>
                      {opt.desc}
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={Boolean(form[opt.key])}
                    onChange={(next) => setForm((prev) => ({ ...prev, [opt.key]: next }))}
                    label={opt.title}
                  />
                </div>
              ))}
            </section>

            {formError && (
              <div
                className="px-4 py-3.5 rounded-2xl text-sm font-semibold flex items-start gap-2"
                style={{ backgroundColor: '#FDECEE', color: '#A33349' }}
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            {/* Save & Publish Button */}
            <button
              type="submit"
              disabled={saving || uploading || analyzingAI}
              className="w-full py-4 px-6 rounded-full text-base sm:text-lg font-bold text-white shadow-lg inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.985] disabled:opacity-65 touch-manipulation"
              style={{ backgroundColor: PALETTE.berryRose }}
            >
              {saving ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Check className="w-5 h-5" strokeWidth={2.6} />
                  Save & Publish
                </>
              )}
            </button>
          </form>
        )}
      </main>

      {/* Cozy Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !deleting && setDeleteTarget(null)}
            className="fixed inset-0 z-50 bg-[#3A2B28]/45 backdrop-blur-sm flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 8 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl p-6 text-center shadow-2xl space-y-4"
              style={{
                backgroundColor: '#FFFFFF',
                border: `1.5px solid ${PALETTE.border}`,
              }}
            >
              {deleteTarget.images?.[0] && (
                <img
                  src={deleteTarget.images[0]}
                  alt={deleteTarget.title}
                  className="w-20 h-24 object-cover rounded-2xl mx-auto shadow-sm"
                />
              )}
              <div>
                <h3
                  className="text-lg font-bold"
                  style={{ fontFamily: PALETTE.headingFont, color: PALETTE.textPrimary }}
                >
                  Delete this item?
                </h3>
                <p className="text-sm mt-1" style={{ color: PALETTE.textMuted }}>
                  “{deleteTarget.title}” will be removed from your catalog.
                </p>
              </div>
              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setDeleteTarget(null)}
                  className="flex-1 py-3 rounded-full text-sm font-bold touch-manipulation"
                  style={{ backgroundColor: PALETTE.lavender, color: PALETTE.textPrimary }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleConfirmDelete}
                  className="flex-1 py-3 rounded-full text-sm font-bold text-white inline-flex items-center justify-center gap-1.5 touch-manipulation disabled:opacity-65"
                  style={{ backgroundColor: '#B4384F' }}
                >
                  {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
                  Yes, Delete
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
