// الكاميرا والموقع: على الموبايل بنستخدم Capacitor، وعلى الويب بنستخدم المتصفح.
import { Capacitor } from '@capacitor/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Geolocation } from '@capacitor/geolocation';

export const isNative = Capacitor.isNativePlatform();

/** يرجّع [lat, lng] أو null لو المستخدم رفض أو الـ GPS مش شغال */
export async function getCurrentPosition(): Promise<[number, number] | null> {
  try {
    if (isNative) {
      const perm = await Geolocation.checkPermissions();
      if (perm.location !== 'granted') {
        const req = await Geolocation.requestPermissions({ permissions: ['location'] });
        if (req.location !== 'granted') return null;
      }
    }
    const p = await Geolocation.getCurrentPosition({
      enableHighAccuracy: true,
      timeout: 8000,
      maximumAge: 60000,
    });
    return [p.coords.latitude, p.coords.longitude];
  } catch {
    return null;
  }
}

/**
 * على الموبايل: يفتح الكاميرا أو المعرض ويرجّع الصورة كـ Blob.
 * يرجّع null لو المستخدم لغى.
 */
export async function takeNativePhoto(): Promise<Blob | null> {
  try {
    const photo = await Camera.getPhoto({
      resultType: CameraResultType.Uri,
      source: CameraSource.Prompt,
      quality: 85,
      width: 1600,
      correctOrientation: true,
      promptLabelHeader: 'صورة المشكلة',
      promptLabelPhoto: 'من المعرض',
      promptLabelPicture: 'صوّر دلوقتي',
      promptLabelCancel: 'إلغاء',
    });
    if (!photo.webPath) return null;
    const res = await fetch(photo.webPath);
    return await res.blob();
  } catch (e) {
    const msg = String((e as Error)?.message ?? e).toLowerCase();
    if (msg.includes('cancel')) return null;
    if (msg.includes('denied') || msg.includes('permission')) {
      throw new Error('اسمح للتطبيق باستخدام الكاميرا من الإعدادات.');
    }
    throw new Error('مش قادر أفتح الكاميرا، جرّب تاني.');
  }
}
