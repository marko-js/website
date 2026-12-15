# Patch Protocol

> [!TLDR]
>
> - Navigations update the live page instead of loading a new document
> - Client state, focus and handlers survive, and the server reuses markup the page already has
> - Enabled per application with the `patches` option
> - Experimental

A server-rendered page usually starts over on every navigation: the browser discards the document, and with it every `<let>`, focused field and scroll position, then parses and resumes a new one. Persisted pages, built on the patch protocol, keep the document. When a link or form targets another route of the same application, the server renders that route as a **patch**, a stream of updates the live page applies to what it already shows. Structure that is new to the page is created from shells the response carries, server values are written in place, and everything else keeps the state it had.

No HTML is compared on either side. The compiler knows every spot where a server value can end up, so a patch writes values straight to those spots, and elements unrelated to server data are left alone.

> [!CAUTION]
> Persisted pages are experimental. The `patches` option, the patch format and the client runtime may change in a minor release.

## Enabling

Pass `patches` to Marko Run's [Vite plugin](../marko-run/vite-plugin.md#patches):

```ts
import { defineConfig } from "vite";
import marko from "@marko/run/vite";

export default defineConfig({
  plugins: [marko({ patches: true })],
});
```

The option compiles every template to answer navigations with patches and installs the client router on each page. It needs a Marko release with patch support.

After a deploy, Marko Run's server declines patch requests from the earlier build before running any handlers. With a static build, the router detects the change on the client. The browser loads the destination of a link or a `GET` form as a document, or submits a `POST` form again.

While patches are experimental, Marko Run's `patches` option is the supported way to use them.

## Navigations

Marko Run's router handles links and `GET` and `POST` forms within the application. This includes routes with a [handler](../marko-run/file-based-routing.md#handler) and no page, such as a sign-out route that redirects to the home page. The router leaves a navigation to the browser when the link or form targets another origin or window, when a modifier key is held, for a `download` link, for a link to a fragment of the current page, and for a link or form with `rel="external"`.

A handled navigation requests the page's patch, at its path with a final `!` (`/about!` for `/about`), with the method and body the browser would send, then applies the response as it streams. With the [static adapter](../marko-run/adapters.md#static), the patch is a file beside the page's HTML, at its path with `.js`.

- The document title and the route's [`+meta`](../marko-run/file-based-routing.md#meta) update with the page.
- A link or form whose answer redirects within the application applies the page it redirects to as a patch, scrolled to the fragment the redirect names, and records one history entry at the final URL. A redirect to another origin loads as a document. A `307` or `308` keeps the form's method and body, which the router's request follows itself, so it loses the fragment it names.
- Back and forward restore the scroll position of the entry being visited. A new entry starts at the top, or at the element its fragment names.
- Back and Forward can reuse up to ten completed responses in memory, regardless of the route's `cache-control`. Entries for different fragments of a page share its response and keep their own scroll positions.
- After a `POST`, Back can restore the page the form was on, even when the form posts to its own URL or redirects. Forward can restore the result without submitting the form again.
- The link or button that started a navigation gives up focus, as with a document load. Focus inside a field stays, and an `autofocus` control on the new page takes focus once.
- A form submitted again while its earlier submission is in flight stops the earlier one and sends the new one, as a browser does.
- A `204` or `205` response leaves the page as it is.

> [!CAUTION]
> Back can show information from before a sign-out or account switch. Use `rel="external"` on the form to leave the navigation to the browser. The browser can also [restore an earlier page](https://web.dev/articles/bfcache#update_stale_or_sensitive_data_after_bfcache_restore).

A handler can render a page or redirect to one. The router applies a patch even when the page shows validation errors or renders [`+404` or `+500`](../marko-run/file-based-routing.md#special-files). A `+500` page lets the application show an error when a handler throws.

For a handler that returns a download, JSON or its own HTML, give the link or form `rel="external"` so the browser makes a single request. Otherwise the handler can run twice and a `POST` can repeat a write.

| When a request fails or returns another kind of response | What happens |
| --- | --- |
| A link or `GET` form receives a non-patch response other than a redirect, `204` or `205`, or its request fails | The browser loads the URL as a document. |
| A `POST` request fails or returns a non-patch response with a status of 500 or higher | The page stays in place. The router does not retry the submission. |
| A `POST` returns a non-patch response below 500, other than a redirect, `204` or `205` | The browser submits the form again. |

Once the router starts reading a patch, a failure to apply it loads the destination as a document. For a `POST`, this means a `GET` at the final URL (see [Lost Form Results](#lost-form-results)).

## Patch Requests

The router sends each patch request with an `x-marko-patch` header naming the page's build, the shells it holds and any shells it needs to restore a [caught error](#caught-errors). Marko Run's server answers a request from a page of another build with a `412`, without running the route's handlers, and the router loads the URL as a document instead, or lets the browser submit the form again. A request with neither `x-marko-patch` nor `Sec-Fetch-Dest`, such as a crawler's, gets the patch for a page that holds nothing.

Two locks keep another site from reading a patch through a `<script src>`. The browser marks that request, like its own load or embed of the URL, with a [`Sec-Fetch-Dest`](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Sec-Fetch-Dest) header other than `empty`, and Marko Run's server answers it with the page at that path rather than a patch. And Marko Run's server sends every patch with `Cross-Origin-Resource-Policy: same-origin`, which keeps the browser from handing a patch to another site's page.

## Caching

A patch uses the route's `cache-control`. If the route sets that header, the response also varies on `x-marko-patch` from the first request. This keeps a cache from serving an earlier patch to a page that now needs a missing shell. The default is `private, no-store`.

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

A component rendered in the same place before and after a navigation keeps its [`<let>`](../reference/core-tag.md#let) values and the elements a script attached to it. A form submission resets the submitted form's uncontrolled fields when the patch updates that form. Fields in other forms keep their values. Consider a search page.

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

Submitting the form updates the results and leaves the filter panel open. The search field's `value=` sets its default. On submission the field shows the query the new page renders, including any changes the server made to the query. Following a link to another search updates the default and leaves the visible text alone. A reset button then returns the field to the new page's query.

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

Here, `title` keeps the text the user typed through a refused save or a successful one. The error appears and clears with `$global.flash`. To show the saved title in the field after submission, use `value=input.post.title` without a change handler (see [Submitted Forms](#submitted-forms)).

## Scripts and Effects

Effects follow the same rules as in client rendering. A [`<script>`](../reference/core-tag.md#script) runs when the content that contains it is created, runs again when a value it reads changes, and its [`$signal`](../reference/language.md#signal) aborts before each rerun and when its content is removed. Content a navigation creates runs its effects once the patch applies.

Markup inserted by a navigation is created by the client, so an inline `<html-script>` in it is added to the page without running.

## Content Security Policy

Each part of a patch runs as a script carrying the [`$global.cspNonce`](../reference/template.md#globalcspnonce) the document was rendered with, as the scripts that resume the page do. An `<html-style>` or `<html-script>` that a patch creates carries the same nonce, as in a client render. A page whose `script-src` allows that nonce navigates with patches. Under a policy that blocks those scripts, each navigation loads the document.

## Supported Pages

Patches apply to the pages Marko Run renders from [route files](../marko-run/file-based-routing.md).

Templates must use the [Tags API](./class-vs-tags-api.md).

## Page Size

Every page includes the client router and the part of the patch runtime its templates use, including pages that otherwise ship no JavaScript. The application template every page loads grows by about 80 B minified (about 10 B with brotli) for each page, for its route pattern, branch and lazy import, and its route patterns let every visitor read the paths of all its pages. A patch build also keeps the client code of every `<let>`, as if something assigned it, and of every `@catch` and `@placeholder`, so a client render or a patch can show them. A page's HTML also carries the markers and values a later patch updates, so a document is larger than the same page built without `patches`.

A patch carries a value for each place server data reaches, even when that value is unchanged. The server knows which shells the page holds from the request header. It leaves out those shells and values the page renders from its own state.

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

When a navigation reaches a [`<try>`](../reference/core-tag.md#try) showing its `@catch`, another server error replaces the catch. Local state inside the catch resets. A navigation that skips the `<try>` leaves it as it was.

When the server renders a catch and the page needs the body's HTML, the next patch request names the missing shell. The server sends it when it reaches that body. For example, a failed search can show an error and the next search can restore the results without losing edits outside the `<try>`. A page that can render the body or already holds its shell can restore it directly. A direct `POST` includes any missing markup to preserve the form result.

During in-place recovery, the page shows the `@placeholder` while the body is pending. Without a placeholder that region stays empty.

If the page needs markup that the patch omits, the catch stays visible while the request is pending. When the `GET` succeeds, the router loads the document. This can happen after a client error or when Back reuses a patch saved before the error. A document load resets state across the page, including edits outside the `<try>`.

If the server catches a rejection for a promise the page itself settles, the page keeps the matching `@catch` if it is already visible. Otherwise the router loads the document.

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

When a patch updates the submitted form, its uncontrolled fields take the defaults the new page renders. A message box clears if the page renders it empty. An edit form shows the saved record. A field bound to a `<let>` keeps the value of that state. Following a link leaves all forms alone.

### Lost Form Results

When the router starts reading a `POST`'s patch but cannot apply it, for example under a Content Security Policy that blocks its scripts, past the nesting limit or across a root layout switch, the router loads a document instead. A `POST` that redirected loads the page it redirected to. A `POST` answered with its page in place, such as a form showing its validation errors, loads the form's URL, and the page that `POST` rendered is lost, since loading it again would post again. A `303` redirect to a page that reads the result from the session lets the browser retrieve it with a `GET`.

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
