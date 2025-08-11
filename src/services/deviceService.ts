import { Request } from 'express';

export interface DeviceInfo {
  userAgent: string;
  deviceType: 'mobile' | 'desktop' | 'tablet';
  browser: string;
  os: string;
  ipAddress: string;
}

export class DeviceService {
  /**
   * Request'ten cihaz bilgilerini çıkar
   */
  static detectDeviceInfo(req: Request): DeviceInfo {
    const userAgent = req.headers['user-agent'] || 'Unknown';
    const ipAddress = this.getClientIP(req);

    return {
      userAgent,
      deviceType: this.detectDeviceType(userAgent),
      browser: this.detectBrowser(userAgent),
      os: this.detectOS(userAgent),
      ipAddress,
    };
  }

  /**
   * Client IP adresini al
   */
  private static getClientIP(req: Request): string {
    // Proxy arkasındaysa gerçek IP'yi al
    const forwardedFor = req.headers['x-forwarded-for'];
    if (forwardedFor) {
      const ips = Array.isArray(forwardedFor) 
        ? forwardedFor[0] 
        : forwardedFor;
      return ips.split(',')[0].trim();
    }

    // Diğer proxy header'ları
    const realIP = req.headers['x-real-ip'];
    if (realIP) {
      return Array.isArray(realIP) ? realIP[0] : realIP;
    }

    // Direct connection
    return req.connection.remoteAddress || 
           req.socket.remoteAddress || 
           '127.0.0.1';
  }

  /**
   * Cihaz tipini tespit et
   */
  private static detectDeviceType(userAgent: string): 'mobile' | 'desktop' | 'tablet' {
    const ua = userAgent.toLowerCase();

    // Tablet detection
    if (ua.includes('ipad') || 
        (ua.includes('android') && !ua.includes('mobile')) ||
        ua.includes('tablet') ||
        ua.includes('playbook') ||
        ua.includes('kindle')) {
      return 'tablet';
    }

    // Mobile detection
    if (ua.includes('mobile') ||
        ua.includes('android') ||
        ua.includes('iphone') ||
        ua.includes('ipod') ||
        ua.includes('blackberry') ||
        ua.includes('windows phone')) {
      return 'mobile';
    }

    // Desktop (default)
    return 'desktop';
  }

  /**
   * Browser'ı tespit et
   */
  private static detectBrowser(userAgent: string): string {
    const ua = userAgent.toLowerCase();

    if (ua.includes('chrome') && !ua.includes('edg')) {
      return 'Chrome';
    } else if (ua.includes('firefox')) {
      return 'Firefox';
    } else if (ua.includes('safari') && !ua.includes('chrome')) {
      return 'Safari';
    } else if (ua.includes('edge')) {
      return 'Edge';
    } else if (ua.includes('opera') || ua.includes('opr')) {
      return 'Opera';
    } else if (ua.includes('ie') || ua.includes('trident')) {
      return 'Internet Explorer';
    } else if (ua.includes('brave')) {
      return 'Brave';
    } else if (ua.includes('vivaldi')) {
      return 'Vivaldi';
    } else {
      return 'Unknown';
    }
  }

  /**
   * İşletim sistemini tespit et
   */
  private static detectOS(userAgent: string): string {
    const ua = userAgent.toLowerCase();

    if (ua.includes('windows')) {
      if (ua.includes('windows nt 10.0')) return 'Windows 10';
      if (ua.includes('windows nt 6.3')) return 'Windows 8.1';
      if (ua.includes('windows nt 6.2')) return 'Windows 8';
      if (ua.includes('windows nt 6.1')) return 'Windows 7';
      if (ua.includes('windows nt 6.0')) return 'Windows Vista';
      if (ua.includes('windows nt 5.1')) return 'Windows XP';
      return 'Windows';
    } else if (ua.includes('mac os x')) {
      if (ua.includes('mac os x 10_15')) return 'macOS Catalina';
      if (ua.includes('mac os x 10_14')) return 'macOS Mojave';
      if (ua.includes('mac os x 10_13')) return 'macOS High Sierra';
      if (ua.includes('mac os x 10_12')) return 'macOS Sierra';
      if (ua.includes('mac os x 10_11')) return 'OS X El Capitan';
      return 'macOS';
    } else if (ua.includes('android')) {
      if (ua.includes('android 11')) return 'Android 11';
      if (ua.includes('android 10')) return 'Android 10';
      if (ua.includes('android 9')) return 'Android 9 (Pie)';
      if (ua.includes('android 8')) return 'Android 8 (Oreo)';
      if (ua.includes('android 7')) return 'Android 7 (Nougat)';
      return 'Android';
    } else if (ua.includes('ios')) {
      if (ua.includes('os 14')) return 'iOS 14';
      if (ua.includes('os 13')) return 'iOS 13';
      if (ua.includes('os 12')) return 'iOS 12';
      return 'iOS';
    } else if (ua.includes('linux')) {
      if (ua.includes('ubuntu')) return 'Ubuntu';
      if (ua.includes('debian')) return 'Debian';
      if (ua.includes('fedora')) return 'Fedora';
      if (ua.includes('centos')) return 'CentOS';
      if (ua.includes('redhat')) return 'Red Hat';
      return 'Linux';
    } else if (ua.includes('freebsd')) {
      return 'FreeBSD';
    } else if (ua.includes('openbsd')) {
      return 'OpenBSD';
    } else if (ua.includes('netbsd')) {
      return 'NetBSD';
    } else {
      return 'Unknown';
    }
  }

  /**
   * Cihaz bilgilerini formatla
   */
  static formatDeviceInfo(deviceInfo: DeviceInfo): string {
    return `${deviceInfo.browser} on ${deviceInfo.os} (${deviceInfo.deviceType})`;
  }

  /**
   * Cihaz bilgilerini kısa formatta döndür
   */
  static getShortDeviceInfo(deviceInfo: DeviceInfo): string {
    return `${deviceInfo.browser} - ${deviceInfo.os}`;
  }

  /**
   * Cihaz tipine göre icon döndür
   */
  static getDeviceIcon(deviceType: 'mobile' | 'desktop' | 'tablet'): string {
    switch (deviceType) {
      case 'mobile':
        return '📱';
      case 'tablet':
        return '📱';
      case 'desktop':
        return '💻';
      default:
        return '🖥️';
    }
  }

  /**
   * Browser icon'ı döndür
   */
  static getBrowserIcon(browser: string): string {
    switch (browser.toLowerCase()) {
      case 'chrome':
        return '🌐';
      case 'firefox':
        return '🦊';
      case 'safari':
        return '🌐';
      case 'edge':
        return '🌐';
      case 'opera':
        return '🌐';
      case 'internet explorer':
        return '🌐';
      case 'brave':
        return '🦁';
      case 'vivaldi':
        return '🌐';
      default:
        return '🌐';
    }
  }
}

export default DeviceService;
