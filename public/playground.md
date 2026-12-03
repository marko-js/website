# Marko Playground

The playground at https://markojs.com/playground compiles and runs Marko 6 entirely in the browser. Its files live in the URL hash, so a playground link is a complete, runnable example that can be written by hand and shared with anyone. Opening a link renders `index.marko` on a server running in a worker, streams the HTML into the preview, and hydrates it.

The playground only runs in a browser. Fetching a link returns the page shell, not the code or its output, so the way to show working Marko is to build a link and hand it to a person.

## Link Format

Each file is written as `path=content`, with both parts percent-encoded by `encodeURIComponent`, and files are joined with `&`:

```
https://markojs.com/playground#index.marko=<encoded content>&tags%2Fmy-tag.marko=<encoded content>
```

A `+` in this form stays a plus, unlike a query string, and a literal `%` must be written as `%25`.

Opening the link replaces the hash with a shorter compressed form. Share links in the plain form above, including when changing a compressed link: one wrong character breaks a compressed link entirely, but changes only one character of code in the plain form.

## Files

| Path                    | Role                                                                          |
| ----------------------- | ----------------------------------------------------------------------------- |
| `index.marko`           | The page entry, rendered with no `input`                                      |
| `tags/<name>.marko`     | A custom tag, used as `<name>`. Files at the root are also discovered as tags |
| `*.css`, `*.module.css` | Imported from a template or script. `.module.css` files are CSS modules       |
| `*.js`, `*.json`        | Imported by relative path                                                     |
| `package.json`          | Pins npm `dependencies` by version, range (`^`, `~`) or dist-tag              |

Bare imports such as `import confetti from "canvas-confetti"` load from npm whether or not `package.json` lists them. Listing them pins a version. A Marko component library listed in `dependencies` makes its tags available in templates. The playground supplies `marko` itself.

## Example

This link renders a list with a live filter. The tag lives in `tags/`, as in a project:

```marko
/* index.marko */
<filter-list items=["Lisbon", "Oslo", "Lima", "Osaka"]/>
```

```marko
/* tags/filter-list.marko */
<let/query="">
<input type="search" placeholder="Filter cities" value:=query>
<ul>
  <for|city|
    of=input.items.filter((city) =>
      city.toLowerCase().includes(query.toLowerCase()),
    )
  >
    <li>${city}</li>
  </for>
</ul>
```

```
https://markojs.com/playground#index.marko=%3Cfilter-list%20items%3D%5B%22Lisbon%22%2C%20%22Oslo%22%2C%20%22Lima%22%2C%20%22Osaka%22%5D%2F%3E%0A&tags%2Ffilter-list.marko=%3Clet%2Fquery%3D%22%22%3E%0A%3Cinput%20type%3D%22search%22%20placeholder%3D%22Filter%20cities%22%20value%3A%3Dquery%3E%0A%3Cul%3E%0A%20%20%3Cfor%7Ccity%7C%20of%3Dinput.items.filter((city)%20%3D%3E%20city.toLowerCase().includes(query.toLowerCase()))%3E%0A%20%20%20%20%3Cli%3E%24%7Bcity%7D%3C%2Fli%3E%0A%20%20%3C%2Ffor%3E%0A%3C%2Ful%3E%0A
```

The link is built with:

```js
const files = {
  "index.marko": "...",
  "tags/filter-list.marko": "...",
};
const link =
  "https://markojs.com/playground#" +
  Object.entries(files)
    .map(
      ([path, content]) =>
        `${encodeURIComponent(path)}=${encodeURIComponent(content)}`,
    )
    .join("&");
```

## Reading a Link

A plain link is read by splitting on `&` and `=` and applying `decodeURIComponent`. A compressed link (everything after `#`) is base64url-encoded `v2` followed by gzipped JSON, an array of `{ path, content }`. Node.js reads it with:

```js
const zlib = require("node:zlib");
const files = JSON.parse(
  zlib.gunzipSync(Buffer.from(hash, "base64url").subarray(2)).toString(),
);
```

Older links whose decoded hash does not start with `v2` use [lz-string](https://www.npmjs.com/package/lz-string): `LZString.decompressFromEncodedURIComponent(hash)`.

## Language Reference

Playground code is Marko 6. The full language reference is at [/docs/reference-full.md](https://markojs.com/docs/reference-full.md), and [/llms.txt](https://markojs.com/llms.txt) indexes every docs page.
