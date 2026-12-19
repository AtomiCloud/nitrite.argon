import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { EmptyState } from './empty-state';

/** The markup of the mascot's image. */
const mascot = (html: string) => html.match(/<img[^>]*seal-lid[^>]*>/)![0];

describe('EmptyState', () => {
  it('loads its mascot with the page when the empty state is the first screen', () => {
    // Arrange: inputs are inline
    // Act
    const html = renderToStaticMarkup(createElement(EmptyState, { title: 'Nothing here', priority: true }));
    // Assert: asked for at once and first in line, so on a slow connection it is not the last thing to show up
    const img = mascot(html);
    expect(img).toContain('loading="eager"');
    expect(img).toContain('fetchPriority="high"');
  });

  it('keeps the mascot lazy, and out of the way of the first screen, by default', () => {
    // Arrange: inputs are inline
    // Act
    const img = mascot(renderToStaticMarkup(createElement(EmptyState, { title: 'Nothing here' })));
    // Assert
    expect(img).toContain('loading="lazy"');
    expect(img).not.toContain('fetchPriority');
  });

  it('tells the browser how wide the mascot is: 128px on phones, 160px from sm', () => {
    // Arrange: inputs are inline
    // Act
    const img = mascot(renderToStaticMarkup(createElement(EmptyState, { title: 'Nothing here' })));
    // Assert: it used to say 160px on every screen, so a phone with a 2.25x to 2.8x screen downloaded the 720px file
    // for a 128px box
    expect(img).toContain('sizes="(min-width: 640px) 160px, 128px"');
  });
});
