import React, { useEffect } from 'react';
import { BRAND_ENTITY, SeoPageConfig } from '../config/seoRegistry';
import { buildSchemaGraph, getAuthoritativeDomain } from '../config/seoHtmlGenerator';

interface SeoHeadManagerProps {
  config: SeoPageConfig;
}

export const SeoHeadManager: React.FC<SeoHeadManagerProps> = ({ config }) => {
  useEffect(() => {
    // 1. Title Tag (Standardized with brand suffix matching SSG generator)
    const fullTitle = config.title.endsWith(`| ${BRAND_ENTITY.name}`)
      ? config.title
      : `${config.title} | ${BRAND_ENTITY.name}`;
    document.title = fullTitle;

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

    const baseDomain = getAuthoritativeDomain();
    const rawPath = typeof window !== 'undefined' && window.location ? window.location.pathname : (config.path || '/');
    const normalizedPath = rawPath.toLowerCase().replace(/\/+$/, '') || '/';
    const fullCanonicalUrl = normalizedPath === '/' ? `${baseDomain}/` : `${baseDomain}${normalizedPath}`;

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
    setMetaTag('meta[property="og:title"]', 'property', 'og:title', fullTitle);
    setMetaTag('meta[property="og:description"]', 'property', 'og:description', config.metaDescription);
    setMetaTag('meta[property="og:url"]', 'property', 'og:url', fullCanonicalUrl);
    setMetaTag('meta[property="og:type"]', 'property', 'og:type', 'website');
    setMetaTag('meta[property="og:site_name"]', 'property', 'og:site_name', BRAND_ENTITY.name);
    setMetaTag('meta[property="og:image"]', 'property', 'og:image', `${baseDomain}/assets/logo.png`);

    // 5. Twitter / X Card Tags
    setMetaTag('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image');
    setMetaTag('meta[name="twitter:title"]', 'name', 'twitter:title', fullTitle);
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

    const graphData = buildSchemaGraph(config, baseDomain);
    scriptEl.textContent = JSON.stringify(graphData, null, 2);

  }, [config]);

  return null; // Side-effect component only (invisible to human UI)
};
