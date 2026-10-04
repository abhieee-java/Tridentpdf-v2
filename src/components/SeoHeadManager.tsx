import React, { useEffect } from 'react';
import { BRAND_ENTITY, SeoPageConfig } from '../config/seoRegistry';

interface SeoHeadManagerProps {
  config: SeoPageConfig;
}

export const SeoHeadManager: React.FC<SeoHeadManagerProps> = ({ config }) => {
  useEffect(() => {
    // 1. Title Tag
    document.title = config.title;

    // Helper function to update or create meta tag
    const setMetaTag = (selector: string, attrName: string, attrVal: string, content: string) => {
      let el = document.querySelector(selector);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attrName, attrVal);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    // Helper function to update link rel
    const setLinkTag = (rel: string, href: string) => {
      let el = document.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
      if (!el) {
        el = document.createElement('link');
        el.setAttribute('rel', rel);
        document.head.appendChild(el);
      }
      el.setAttribute('href', href);
    };

    const getBaseDomain = (): string => {
      const envDomain =
        import.meta.env.VITE_APP_URL ||
        import.meta.env.PUBLIC_URL ||
        import.meta.env.SITE_URL ||
        import.meta.env.DOMAIN;

      if (envDomain && typeof envDomain === 'string' && envDomain.trim().length > 0) {
        const clean = envDomain.trim().replace(/\/$/, '');
        if (!clean.includes('ravi') && !clean.includes('tridentpdf.com')) {
          return clean;
        }
      }

      if (typeof window !== 'undefined' && window.location && window.location.origin) {
        const origin = window.location.origin.replace(/\/$/, '');
        if (!origin.includes('ravi') && !origin.includes('tridentpdf.com') && origin.includes('tridentpdf.vercel.app')) {
          return origin;
        }
      }

      return BRAND_ENTITY.websiteUrl.replace(/\/$/, '');
    };

    const baseDomain = getBaseDomain();
    const currentPath = typeof window !== 'undefined' && window.location ? window.location.pathname : (config.path || '/');
    const cleanPath = currentPath.startsWith('/') ? currentPath : `/${currentPath}`;
    const fullCanonicalUrl = `${baseDomain}${cleanPath === '/' ? '' : cleanPath}`;

    // 2. Standard Search Engine Meta Tags
    setMetaTag('meta[name="description"]', 'name', 'description', config.metaDescription);
    setMetaTag('meta[name="keywords"]', 'name', 'keywords', config.keywords.join(', '));
    setMetaTag('meta[name="robots"]', 'name', 'robots', 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1');
    setMetaTag('meta[name="googlebot"]', 'name', 'googlebot', 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1');
    setMetaTag('meta[name="bingbot"]', 'name', 'bingbot', 'index, follow, max-snippet:-1, max-image-preview:large');
    setMetaTag('meta[name="author"]', 'name', 'author', BRAND_ENTITY.publisher);
    setLinkTag('canonical', fullCanonicalUrl);

    // 3. Generative Engine Optimization (GEO) & AI Search Tags
    setMetaTag('meta[name="chatgpt:description"]', 'name', 'chatgpt:description', `${config.geoAnswer.whatIsIt} ${config.geoAnswer.whatItDoes} 100% private in browser memory.`);
    setMetaTag('meta[name="perplexity:topics"]', 'name', 'perplexity:topics', config.keywords.slice(0, 5).join(', '));
    setMetaTag('meta[name="searchgpt:type"]', 'name', 'searchgpt:type', 'utility_tool');
    setMetaTag('meta[name="ai:privacy"]', 'name', 'ai:privacy', 'Zero Server Uploads - Client-Side Browser Memory Only');
    setMetaTag('meta[name="ai:compliance"]', 'name', 'ai:compliance', 'DPDP Act 2023 Compliant');

    // 4. OpenGraph Social Tags
    setMetaTag('meta[property="og:title"]', 'property', 'og:title', config.title);
    setMetaTag('meta[property="og:description"]', 'property', 'og:description', config.metaDescription);
    setMetaTag('meta[property="og:url"]', 'property', 'og:url', fullCanonicalUrl);
    setMetaTag('meta[property="og:type"]', 'property', 'og:type', 'website');
    setMetaTag('meta[property="og:site_name"]', 'property', 'og:site_name', BRAND_ENTITY.name);
    setMetaTag('meta[property="og:image"]', 'property', 'og:image', `${baseDomain}/assets/logo.png`);

    // 5. Twitter / X Card Tags
    setMetaTag('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image');
    setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', config.title);
    setMetaTag('meta[name="twitter:description"]', 'name', 'twitter:description', config.metaDescription);
    setMetaTag('meta[name="twitter:image"]', 'name', 'twitter:image', `${baseDomain}/assets/logo.png`);

    // 6. JSON-LD Structured Data Injection (AEO / GEO Knowledge Graph)
    const scriptId = 'json-ld-structured-data';
    let scriptEl = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = scriptId;
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }

    // Organization & Brand Knowledge Graph
    const organizationSchema = {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      '@id': `${baseDomain}/#organization`,
      'name': BRAND_ENTITY.publisher,
      'legalName': BRAND_ENTITY.publisher,
      'url': baseDomain,
      'logo': `${baseDomain}/assets/logo.png`,
      'email': BRAND_ENTITY.contactEmail,
      'description': BRAND_ENTITY.description,
      'sameAs': [
        'https://github.com/kalitaabhijit'
      ]
    };

    // WebSite Knowledge Graph
    const websiteSchema = {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${baseDomain}/#website`,
      'url': baseDomain,
      'name': BRAND_ENTITY.name,
      'description': BRAND_ENTITY.description,
      'publisher': {
        '@id': `${baseDomain}/#organization`
      },
      'potentialAction': {
        '@type': 'SearchAction',
        'target': `${baseDomain}/#search?q={search_term_string}`,
        'query-input': 'required name=search_term_string'
      }
    };

    // WebApplication / SoftwareApplication Schema
    const softwareSchema = {
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      '@id': `${fullCanonicalUrl}/#software`,
      'name': `${BRAND_ENTITY.name} - ${config.h1Title}`,
      'applicationCategory': 'UtilitiesApplication',
      'operatingSystem': 'All (Web Browser)',
      'browserRequirements': 'Requires HTML5, WebAssembly, and JavaScript support',
      'url': fullCanonicalUrl,
      'description': config.metaDescription,
      'featureList': [
        '100% Client-Side WebAssembly Processing',
        'Zero Server Document Uploads',
        'DPDP Act 2023 Data Privacy Compliance',
        config.geoAnswer.whatItDoes
      ],
      'publisher': {
        '@id': `${baseDomain}/#organization`
      },
      'offers': {
        '@type': 'Offer',
        'price': '0',
        'priceCurrency': 'USD',
        'availability': 'https://schema.org/InStock'
      }
    };

    // BreadcrumbList Schema
    const breadcrumbSchema = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      'itemListElement': [
        {
          '@type': 'ListItem',
          'position': 1,
          'name': 'Home',
          'item': baseDomain,
        },
        {
          '@type': 'ListItem',
          'position': 2,
          'name': config.categoryName,
          'item': `${baseDomain}/#tools`,
        },
        ...(config.path !== '/'
          ? [
              {
                '@type': 'ListItem',
                'position': 3,
                'name': config.h1Title,
                'item': fullCanonicalUrl,
              },
            ]
          : []),
      ],
    };

    // FAQPage Schema (AEO Engine)
    const faqSchema = config.faqs.length > 0 ? {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      'mainEntity': config.faqs.map(faq => ({
        '@type': 'Question',
        'name': faq.question,
        'acceptedAnswer': {
          '@type': 'Answer',
          'text': faq.answer,
        },
      })),
    } : null;

    // HowTo Schema for Tool Pages
    const howToSchema = config.geoAnswer.howToUseSteps.length > 0 && config.path !== '/' ? {
      '@context': 'https://schema.org',
      '@type': 'HowTo',
      'name': `How to use ${config.h1Title}`,
      'description': config.metaDescription,
      'step': config.geoAnswer.howToUseSteps.map((stepText, idx) => ({
        '@type': 'HowToStep',
        'position': idx + 1,
        'name': `Step ${idx + 1}`,
        'text': stepText,
      })),
    } : null;

    // Speakable Specification (AEO / Voice Search Engine)
    const speakableSchema = {
      '@context': 'https://schema.org',
      '@type': 'SpeakableSpecification',
      'cssSelector': ['h1', 'h2', 'p', '.faq-answer']
    };

    // Combine all valid schemas into JSON-LD @graph
    const graphData = {
      '@context': 'https://schema.org',
      '@graph': [
        organizationSchema,
        websiteSchema,
        softwareSchema,
        breadcrumbSchema,
        speakableSchema,
        ...(faqSchema ? [faqSchema] : []),
        ...(howToSchema ? [howToSchema] : []),
      ],
    };

    scriptEl.textContent = JSON.stringify(graphData, null, 2);

  }, [config]);

  return null; // Side-effect component only (invisible to human UI)
};
