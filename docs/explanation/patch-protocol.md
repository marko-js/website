# Patch Protocol

> [!TLDR]
>
> - Navigations update the live page instead of loading a new document
> - Client state, focus and handlers survive, and the server sends only what changed
> - Enabled per application with the `patches` option
> - Experimental

A server-rendered page usually starts over on every navigation: the browser discards the document, and with it every `<let>`, focused field and scroll position, then parses and resumes a new one. Persisted pages, built on the patch protocol, keep the document. When a link or form targets another route of the same application, the server renders that route as a **patch**, a stream of updates the live page applies to what it already shows. Structure that is new to the page is created from shells the response carries, values that changed are written in place, and everything else keeps the state it had.

No HTML is compared on either side. The compiler knows every spot where a server value can end up, so a patch writes values straight to those spots, and elements unrelated to server data are left alone.

> [!CAUTION]
> Persisted pages are experimental. The `patches` option, the patch format and the client runtime may change in a minor release.

## Enabling

In Marko Run, pass `patches` to the [Vite plugin](../marko-run/vite-plugin.md#patches):

```ts
import { defineConfig } from "vite";
import marko from "@marko/run/vite";

export default defineConfig({
  plugins: [marko({ patches: true })],
});
```

The option compiles every template to answer navigations with patches and installs the client router on each page. It needs a Marko release with patch support.

Each build answers only the pages it rendered. After a deploy, a page loaded from the earlier build loads its next navigation as a document, and a form it submits is sent again by the browser.

### Without Marko Run

An application built on [`@marko/vite`](https://github.com/marko-js/vite) alone passes the same option to that plugin, and serves patches from its own server. `@marko/vite/patch` provides the build's side of the protocol:

- On the server, `patchRequestKind(headers)` tells a patch request from this build's pages apart from one sent by a page of another build, and gives no kind to a request the browser sends to load or embed the URL itself. `template.patch(input, headers)` renders the patch, and `patchResponseHeaders(kind, headers)` gives the response its content type, caching and `Cross-Origin-Resource-Policy`, which a server sends with every patch. The content type is the patch's, so an answer other than the patch, such as a redirect, keeps its own. All three take the request's headers as a [`Headers`](https://developer.mozilla.org/en-US/docs/Web/API/Headers) object, which a Node server builds from `req.headers`.
- In the browser, `patch($global, signal, replay)` returns the headers for a navigation's request and a function that applies the response: `apply(response, onCommit, onApplied, onEnd, onFail)`. Pass `replay` as `true` when applying again a response kept from an earlier visit, as on back or forward. `onCommit` runs once, before the response first changes the page, which is where a router records the history entry. `onApplied` runs as each part applies, `onEnd` once the whole response has applied, and `onFail` when the response cannot apply, where a router loads the URL as a document instead. Aborting `signal` stops the response. `apply` applies only a response typed as JavaScript, and calls `onFail` for any other answer from the application, such as a file a user uploaded.

A page's patch is served at the page's path with a final `!`, the convention Marko Run follows:

```js
import {
  PatchRequestKind,
  patchRequestKind,
  patchResponseHeaders,
} from "@marko/vite/patch";
import ProductList from "./product-list.marko";

export function handler(req, res) {
  const url = new URL(req.url, "http://localhost");
  const input = { sort: url.searchParams.get("sort") || "price" };
  const headers = new Headers(req.headers);
  // A browser's own load or embed of the URL has no kind.
  const kind = url.pathname === "/products!" && patchRequestKind(headers);

  if (url.pathname === "/products") {
    res.setHeader("content-type", "text/html; charset=utf-8");
    ProductList.render(input).pipe(res);
  } else if (kind) {
    const stale = kind === PatchRequestKind.Stale;
    res.writeHead(stale ? 412 : 200, patchResponseHeaders(kind, headers));
    if (stale) res.end();
    else ProductList.patch(input, headers).pipe(res);
  }
}
```

Two locks keep another site from reading a patch through a `<script src>`. The browser marks that request, like its own load of the URL, with a [`Sec-Fetch-Dest`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Sec-Fetch-Dest) header other than `empty`, which `patchRequestKind` gives no kind, so the handler sends no patch. And the `Cross-Origin-Resource-Policy: same-origin` that `patchResponseHeaders` adds keeps the browser from handing a patch to another site's page, which is why every patch is sent with those headers. A request with neither `x-marko-patch` nor `Sec-Fetch-Dest`, such as a crawler's, gets the patch holding nothing. A request from a page of another build is answered with a `412`, and that page's `apply` calls `onFail`.

## Navigations

Marko Run's router handles a click on a link to another page of the application, and the submission of a `GET` or `POST` form to one. It also handles a link to a route with no page that answers `GET`, such as a handler that signs the user out: when the handler redirects, the page it redirects to arrives as a patch, a `204` or `205` leaves the page as it is, and anything else it answers, such as a download, loads the URL as a document, which runs the handler again. A form to a route with no page is the browser's to submit. The router also leaves a navigation to the browser when the link or form targets another origin or window, when a modifier key is held, for a `download` link, for a link to a fragment of the current page, and for a link or form with `rel="external"`.

A handled navigation requests the page's patch, at its path with a final `!` (`/about!` for `/about`), with the method and body the browser would send, then applies the response as it streams. With the [static adapter](../marko-run/adapters.md#static), the patch is a file beside the page's HTML, at its path with `.js`.

- The document title and the route's [`+meta`](../marko-run/file-based-routing.md#meta) update with the page.
- A link or form whose answer redirects within the application applies the page it redirects to as a patch, scrolled to the fragment the redirect names, and records one history entry at the final URL. A redirect to another origin loads as a document. A `307` or `308` keeps the form's method and body, which the router's request follows itself, so it loses the fragment it names.
- Back and forward restore the scroll position of the entry being visited. A new entry starts at the top, or at the element its fragment names.
- Back and forward to one of the ten most recent entries apply the response that entry received, without a new request, whatever its route's `cache-control`, unless a form has posted since (a sign-out, say). After a `POST`, every entry is requested again.
- Back from the page a form posted to its own URL shows the page the form was on.
- The link or button that started a navigation gives up focus, as with a document load. Focus inside a field stays, and an `autofocus` control on the new page takes focus once.
- A form submitted again while its earlier submission is in flight stops the earlier one and sends the new one, as a browser does.
- A `204` or `205` response leaves the page as it is.

A page's [handler](../marko-run/file-based-routing.md#handler) is expected to answer a link or form with the page or a redirect. Only a response typed as JavaScript applies as a patch: any other answer, such as JSON or HTML the handler writes itself, loads the URL as a document instead, so a `POST` form is followed by a `GET`. Such links and forms take `rel="external"`.

Whenever a response cannot apply as a patch (a response that is not a patch, a link whose request fails, or a build the page does not match), the router loads the URL as a document instead. A `POST` that redirected loads the page it redirected to, without posting again, while one answered with its page in place loads the form's URL (see [Lost Form Results](#lost-form-results)). A `POST` whose request fails is never sent again, and the page stays as it is. Routes such as [`+404` and `+500`](../marko-run/file-based-routing.md#special-files) render as patches like any other page.

## Caching

A patch carries its route's `cache-control`, as the page's document does, and `private, no-store` where the route sets none. Where the route sets one and the request names shells the page already holds, the patch also varies on the `x-marko-patch` request header, since its body depends on them.

## Shared Layouts

A [layout](../marko-run/file-based-routing.md#layoutmarko) can own state while the page inside it changes. Consider a shop with a cart drawer in the layout, whose cart [middleware](../marko-run/file-based-routing.md#middleware) loads for every request:

```ts
/* src/routes/+middleware.ts */
export default Run.ALL(async (ctx, next) => {
  ctx.cart = await getCart(ctx.request);
  // The drawer renders in the browser, which reads the cart from `$global`.
  ctx.serializedGlobals.cart = true;
  return next();
});
```

```marko
/* src/routes/+layout.marko */
export interface Input {
  content: Marko.Body;
}

<let/cartOpen=false>

<header>
  <a href="/">Shop</a>
  <button onClick() { cartOpen = !cartOpen }>
    Cart (${$global.cart.count})
  </button>
</header>

<if=cartOpen>
  <aside class="cart-drawer">
    <for|item| of=$global.cart.items by=(item) => item.id>
      <p>${item.name}</p>
    </for>
  </aside>
</if>

<main><${input.content}/></main>
```

```marko
/* src/routes/products/+page.marko */
<h1>Products</h1>
<a href="/about">About us</a>
```

With the drawer open, following the link to `/about` replaces the page inside `<main>` and updates the cart count from the server's response. The drawer stays open, because `cartOpen` belongs to the layout, which is patched in place rather than rendered again. Without persisted pages, the link loads a new document and the drawer closes.

## Client State

State belongs to the page, as it does in client rendering. A component rendered in the same place before and after a navigation keeps its [`<let>`](../reference/core-tag.md#let) values, what its fields show and the elements a script attached to it. That includes the fields of the form whose submission started the navigation. Consider a search page:

```marko
<form method="get">
  <input name="q" value=$global.search.q>
  <button>Search</button>
</form>

<let/expanded=false>
<button onClick() { expanded = !expanded }>Filters</button>
<if=expanded>
  <filter-panel/>
</if>
```

Submitting the form patches the results in, while the open filter panel stays open and the search field keeps its text. The field's `value=` is its default, and a patch writes it as a client render does: the default moves to the query the new page renders, and the field keeps showing what it showed, whether or not the user changed it. A link to another search leaves the field's text as it was, and a reset button returns the field to the new page's query.

A field bound to state, with `value:=` or with `value=` and a [`valueChange=`](./controllable-components.md) handler, shows that state. A `<let>` keeps its value through a patch, while a value read from the page's input or `$global` is the new page's. The field's default stays the value it was created with, so a reset returns it there, as [Form Reset](../reference/native-tag.md#form-reset) describes.

## Forms

A form written for the browser works as it is: `method="get"` or `method="post"`, named fields, and a handler that answers as it would without JavaScript. The router sends the submission as the browser would and applies the answer as a patch.

- After a successful change, redirect with `303` to the page to show, the same page (`ctx.back()`) or the new item's. A reload doesn't post again.
- After a refused submission, render the form again with the submitted values and the errors. Either answer the `POST` with the page and a `422` (or `400`) status, or redirect back with `303` and render the values and errors the handler kept in the session.
- After a change that shows nothing new, answer `204`, and the page stays as it is, fields included. A `205` does the same.

Read flash messages, errors and the old input from data each render reads again: the page's input or `$global`. A `<let>` seeded from them once keeps its value across a navigation, so it would never show the next error. The state a field is bound to can start from the old input, so that a document load of the answer shows it, as in this form, whose app serializes its session's flash as `$global.flash`, listing `flash` in `serializedGlobals` on every page so that a page with none clears it (see [Serialized Globals](#serialized-globals)):

```marko
<let/title=$global.flash?.values?.title ?? input.post.title>

<form method="post">
  <input name="title" value:=title>
  <if=$global.flash?.errors?.title>
    <p>${$global.flash.errors.title}</p>
  </if>
  <button>Save</button>
</form>
```

As the answer arrives, the submitted form's uncontrolled fields and fields bound to a `<let>` keep what they show, as in every other form on the page. Above, `title` keeps the text the user typed through a refused save, which is the old input, and through a successful one, while the error shows and clears with `$global.flash`. A part of the page that renders `input.post.title` itself shows the record as the new page renders it. A message box also keeps the message it sent (see [Submitted Forms](#submitted-forms)).

## Scripts and Effects

Effects follow the same rules as in client rendering. A [`<script>`](../reference/core-tag.md#script) runs when the content that contains it is created, runs again when a value it reads changes, and its [`$signal`](../reference/language.md#signal) aborts before each rerun and when its content is removed. Content a navigation creates runs its effects once the patch applies.

Markup inserted by a navigation is created by the client, so an inline `<html-script>` in it is added to the page without running.

## Content Security Policy

Each part of a patch runs as a script carrying the [`$global.cspNonce`](../reference/template.md#globalcspnonce) the document was rendered with, as the scripts that resume the page do. An `<html-style>` or `<html-script>` that a patch creates carries the same nonce, as in a client render. A page whose `script-src` allows that nonce navigates with patches. Under a policy that blocks those scripts, each navigation loads the document.

## Supported Pages

Patches apply to the pages Marko Run renders from [route files](../marko-run/file-based-routing.md), and to the pages a `@marko/vite` server answers with `template.patch`.

Templates must use the [Tags API](./class-vs-tags-api.md).

## Page Size

Every page includes the client router and the part of the patch runtime its templates use, including pages that otherwise ship no JavaScript. The application template every page loads grows by about 80 B minified (about 10 B with brotli) for each page, for its route pattern, branch and lazy import, and its route patterns let every visitor read the paths of all its pages. A patch build also keeps the client code of every `<let>`, as if something assigned it, and of every `@catch` and `@placeholder`, so a client render or a patch can show them. A page's HTML also carries the markers and values a later patch updates, so a document is larger than the same page built without `patches`.

A patch carries the values that changed and the shells of content new to the page. It leaves out values the page already renders from its own state, and shells the page has already received.

## Limitations

The following cases behave differently from a document load or a client render.

### Constant Identity

When a patch creates part of a page, such as an `<if>` branch or a loop row, the template constants it sets up there (a `<const>` object or array or a member of one, a `<define>`) are new copies rather than the page's own. Code comparing them by identity sees different values:

```marko
<const/sizes=[{ code: "s" }, { code: "m" }, { code: "l" }]/>
<if=input.sizing>
  <let/size=sizes[input.start]/>
  <button onClick() { size = sizes[(sizes.indexOf(size) + 1) % 3] }>
    Next size
  </button>
  <span>${size.code}</span>
</if>
```

If a patch creates the `<if>` with a `start` of `0`, `sizes.indexOf(size)` is `-1`, so the button shows `s` again instead of `m`. Comparing by a key, as in `sizes.findIndex((s) => s.code === size.code)`, finds the item either way. The same holds where a patch changes a constant without creating anything: with `<const/view=(input.wide ? Wide : Narrow)/>` choosing between two `<define>` tags, `view === Wide` is false after a patch switches it back to `Wide`. A document load and a client render keep identity.

### Caught Errors

Once a [`<try>`](../reference/core-tag.md#try) shows its `@catch`, a navigation that would render its body again loads the URL as a document. A rejection the server catches for a promise the page itself settles, where the page does not show that `@catch`, also loads the document.

### Stylesheets

CSS that a page loaded stays applied after navigating away from it. Scoping a page's styles to its own markup keeps them off the pages that follow.

### Deep Nesting

Patches stop at a lower depth than documents. The server renders a patch up to about 678 levels of nested tags, and Chromium and Firefox parse one up to about 510 levels, so a navigation to a page nested deeper than that loads it as a document. With `patches` on, the server renders the page itself up to about 815 levels, where a build without patches reaches about 1,736.

### Repeated Effects

An effect that reads a value the server builds, such as an object, a function over input or the whole `$global`, runs again when the page navigates to the same URL with the same input.

### Serialized Globals

A patch sends the `$global` keys its page lists in `serializedGlobals`, so list the same keys on every page. A key with no value is sent as `undefined`, which clears it on the live page, while a key a page leaves out of its selection keeps its old value there.

### Root Layouts

A navigation that changes which template renders the page's `<html>`, such as an `<if>` and `<else>` choosing between two layouts that each render `<html>`, loads the URL as a document. In Marko Run, a single root [`+layout.marko`](../marko-run/file-based-routing.md#layoutmarko) that renders `<html>`, `<head>` and `<body>` for every route, with the layouts of route groups nested inside it, keeps navigations between those routes patched.

### Patch URLs

A page's patch URL extends the page's path, so a rule written for exactly that path misses it. A CDN, proxy or firewall rule for `/admin/*`, and a cookie with `Path=/admin`, cover `/admin/users!`, while a rule for exactly `/admin` misses `/admin!`. A rule matching `/admin*` or `^/admin(!|/.*)?$` covers the whole section, and a cookie the section's top page reads takes a path above it (`Path=/`). Marko Run's own middleware runs for every patch, since it routes by the page's path. With the static adapter, the patch of `/admin` is `/admin.js`, which `/admin*` matches too.

Marko Run's server answers a URL ending in `!` with a patch unless the browser marks the request as its own load or embed of the URL: for the router, `/blog/launch!` is the patch of `/blog/launch`, while a browser loading `/blog/launch!` itself gets the page at that path. A static build's crawler sends no such mark, so with the static adapter every URL ending in `!` is a patch URL and no crawled page's value ends in `!`. No route segment or public file ends in `!`, counting an `.html` or `.htm` file without its extension. With the static adapter, no route or public file takes a page's `.js` file (`about.js`, `blog/index.js`), no route ends in `index`, and no crawled page takes another page's patch file, as a `$slug` of `index` or a page at `/blog/node.js` beside one at `/blog/node` would.

### Submitted Forms

In a submitted form, an uncontrolled field or a field bound to a `<let>` keeps what it shows once the answer arrives, where a document load shows each field as the new page renders it. A message box keeps the message it sent, and an edit form keeps the text the user typed even where the saved record differs. An uncontrolled field's default moves to what the new page renders, so a reset button returns it there: an empty message box, or the saved record.

### Lost Form Results

When a `POST`'s patch cannot apply, for example under a Content Security Policy that blocks its scripts, after a caught `<try>`, past the nesting limit or across a root layout switch, the router loads a document instead. A `POST` that redirected loads the page it redirected to. A `POST` answered with its page in place, such as a form showing its validation errors, loads the form's URL, and the page that `POST` rendered is lost, since loading it again would post again. Answering a `POST` with a redirect to its result keeps the result in every case.

### Browser Behaviors

A patched navigation keeps the document, so these follow the first document load rather than each page:

- Assistive technology announces no new page, as it does for a document load.
- `document.referrer` keeps the first document's referrer.
- A `Refresh` response header is not followed.
- A link's `ping` is not sent.
- A `<base target>` does not apply to links and forms, which patch in place.

### Older Browsers

In browsers older than Chrome 112, Firefox 111 and Safari 16.4, a form the router submits leaves out the `name` and `value` of the button that submitted it, so a form with several submit buttons cannot tell them apart there.

Browsers older than Chrome 80, Firefox 90 and Safari 16.4 send no `Sec-Fetch-Dest`. Loading a URL ending in `!` there shows the patch of its page rather than the page at that path, and `Cross-Origin-Resource-Policy` alone keeps another site's `<script src>` from reading a patch.
