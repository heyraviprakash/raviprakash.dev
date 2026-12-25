import { DOCUMENT, PlatformLocation } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { SITE_CONFIG } from '../data/site';

export interface Breadcrumb {
  name: string;
  path: string;
}

export interface SeoConfig {
  title: string;
  description: string;
  type?: 'website' | 'article';
  image?: string;
  imageAlt?: string;
  imageWidth?: number;
  imageHeight?: number;
  publishedTime?: string;
  tags?: readonly string[];
  /** Trail below the home page, ending with the current page. */
  breadcrumbs?: readonly Breadcrumb[];
  /** Marks the page as the author's profile. */
  profile?: boolean;
  robots?: string;
}

const INDEX = 'index, follow, max-image-preview:large';
const PAGE_LD_ID = 'cn-page-ld';

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly titleService = inject(Title);
  private readonly metaService = inject(Meta);
  private readonly document = inject(DOCUMENT);
  private readonly location = inject(PlatformLocation);

  update({
    title,
    description,
    type = 'website',
    image = SITE_CONFIG.assets.heroVisual,
    imageAlt = `${SITE_CONFIG.creator.name}, ${SITE_CONFIG.creator.role}`,
    imageWidth = image === SITE_CONFIG.creator.avatar ? 1024 : 1200,
    imageHeight = image === SITE_CONFIG.creator.avatar ? 1024 : 896,
    publishedTime,
    tags = [],
    breadcrumbs = [],
    profile = false,
    robots = INDEX,
  }: SeoConfig): void {
    // The author's name belongs in every title, but only once.
    const fullTitle = title.includes(SITE_CONFIG.creator.name)
      ? title
      : `${title} | ${SITE_CONFIG.creator.name}`;
    const absoluteImage = this.absolute(image);
    // Always the public address, without query, hash or trailing slash, so
    // preview deployments and filtered lists never compete with the real page.
    const canonicalUrl = this.absolute(this.location.pathname.replace(/\/+$/, '') || '/');

    this.titleService.setTitle(fullTitle);
    this.metaService.updateTag({ name: 'description', content: description });
    this.metaService.updateTag({ name: 'author', content: SITE_CONFIG.creator.name });
    this.metaService.updateTag({ name: 'robots', content: robots });
    this.metaService.updateTag({ property: 'og:title', content: fullTitle });
    this.metaService.updateTag({ property: 'og:description', content: description });
    this.metaService.updateTag({ property: 'og:type', content: type });
    this.metaService.updateTag({ property: 'og:url', content: canonicalUrl });
    this.metaService.updateTag({ property: 'og:site_name', content: SITE_CONFIG.brandName });
    this.metaService.updateTag({ property: 'og:image', content: absoluteImage });
    this.metaService.updateTag({ property: 'og:image:secure_url', content: absoluteImage });
    this.metaService.updateTag({
      property: 'og:image:type',
      content: absoluteImage.endsWith('.png') ? 'image/png' : 'image/jpeg',
    });
    this.metaService.updateTag({ property: 'og:image:width', content: String(imageWidth) });
    this.metaService.updateTag({ property: 'og:image:height', content: String(imageHeight) });
    this.metaService.updateTag({ property: 'og:image:alt', content: imageAlt });
    this.metaService.updateTag({ name: 'twitter:title', content: fullTitle });
    this.metaService.updateTag({ name: 'twitter:description', content: description });
    this.metaService.updateTag({ name: 'twitter:image', content: absoluteImage });
    this.metaService.updateTag({ name: 'twitter:image:alt', content: imageAlt });

    if (publishedTime) {
      this.metaService.updateTag({ property: 'article:published_time', content: publishedTime });
      this.metaService.updateTag({ property: 'article:author', content: this.absolute('/about') });
    } else {
      this.metaService.removeTag('property="article:published_time"');
      this.metaService.removeTag('property="article:author"');
    }

    const indexable = !robots.startsWith('noindex');
    this.setCanonical(indexable ? canonicalUrl : null);

    const person = { '@id': this.absolute('/#ravi-prakash') };
    const graph: object[] = [];
    if (indexable && type === 'article') {
      graph.push({
        '@type': 'BlogPosting',
        '@id': `${canonicalUrl}#article`,
        headline: title,
        description,
        url: canonicalUrl,
        mainEntityOfPage: canonicalUrl,
        datePublished: publishedTime,
        inLanguage: 'en',
        image: absoluteImage,
        keywords: tags.join(', '),
        author: {
          '@type': 'Person',
          ...person,
          name: SITE_CONFIG.creator.name,
          url: this.absolute('/about'),
        },
        publisher: person,
        isPartOf: { '@id': this.absolute('/#website') },
      });
    }
    if (indexable && profile) {
      graph.push({
        '@type': 'ProfilePage',
        '@id': `${canonicalUrl}#profile`,
        url: canonicalUrl,
        name: fullTitle,
        mainEntity: person,
      });
    }
    if (indexable && breadcrumbs.length > 0) {
      graph.push({
        '@type': 'BreadcrumbList',
        itemListElement: [{ name: 'Home', path: '/' }, ...breadcrumbs].map((crumb, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: crumb.name,
          item: this.absolute(crumb.path),
        })),
      });
    }
    this.setPageStructuredData(graph);
  }

  private absolute(pathOrUrl: string): string {
    return new URL(pathOrUrl, `${SITE_CONFIG.siteUrl}/`).href;
  }

  private setCanonical(url: string | null): void {
    let link = this.document.head.querySelector('link[rel="canonical"]');
    if (!url) {
      link?.remove();
      return;
    }
    if (!link) {
      link = this.document.createElement('link');
      link.setAttribute('rel', 'canonical');
      this.document.head.appendChild(link);
    }
    link.setAttribute('href', url);
  }

  private setPageStructuredData(graph: object[]): void {
    let script = this.document.getElementById(PAGE_LD_ID);
    if (graph.length === 0) {
      script?.remove();
      return;
    }
    if (!script) {
      script = this.document.createElement('script');
      script.id = PAGE_LD_ID;
      script.setAttribute('type', 'application/ld+json');
      this.document.head.appendChild(script);
    }
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': graph,
    }).replace(/</g, '\\u003c');
  }
}
