# Custom Tag Discovery

Custom Tags in Marko allow for reusing markup across the application.

## Priority

When you use a `<Tag>` in Marko it is resolved in the following order:

- [Local Variable Custom Tags](#local-variable-custom-tags) <!-- this isn't a table of contents, prettier 😠 -->
- [Relative Custom Tags](#relative-custom-tags)
- [Installed Custom Tags](#installed-custom-tags)
- [Supporting Files](#supporting-files)

## Local Variable Custom Tags

If a tag name starts with an uppercase letter, Marko first checks for a local variable with the same name.

This is useful for importing custom tags that can't be [discovered automatically](#relative-custom-tags).

```marko
import MyTag from "./my-tag.marko"

<MyTag/>
```

or when using the [`<define>` tag](./core-tag.md#define)

```marko
<define/MyTag|input: { name: string }| foo=1>
  <span>Hello ${input.name}</span>
</>

<MyTag name="HTML"/>
<MyTag name="Marko"/>
```

> [!NOTE]
> If you need to reference a local variable that is _not_ `PascalCase`, you can do so using a [dynamic tag](./language.md#dynamic-tags).
>
> ```marko
> import { camelCaseTag } from "somewhere"
>
> <${camelCaseTag} />
> ```

### Re-exporting Templates

A `.marko` file can re-export several templates by name. This lets the compiler follow each import to its template and include the browser code it needs.

```marko
/* sales-views.marko */
export { default as SalesChart } from "./sales-chart.marko"
export { default as SalesTable } from "./sales-table.marko"
```

A [dynamic tag](./language.md#dynamic-tags) can switch between the imported views while passing the same data to both.

```marko
/* sales-report.marko */
import { SalesChart, SalesTable } from "./sales-views.marko"

<let/showTable=false/>
<button onClick() { showTable = !showTable }>
  Show ${showTable ? "chart" : "table"}
</button>
<${showTable ? SalesTable : SalesChart} sales=input.sales/>
```

[Grouping folders](#grouping-folders) organize tags that Marko discovers by name without an import.

## Relative Custom Tags

If Marko did not resolve a [local variable tag name](#local-variable-custom-tags) it checks the file system. From the current file, it looks recursively upward for:

- `tags/TAG_NAME.marko`
- `tags/TAG_NAME/index.marko`
- `tags/TAG_NAME/TAG_NAME.marko`

Any of these may also sit one level deep inside a [grouping folder](#grouping-folders).

Let's take a look at an example directory structure to understand this better:

```text
tags/
    app-header.marko
    app-footer.marko
pages/
    about/
        tags/
            team-members.marko
        page.marko
    home/
        tags/
            home-banner.marko
        page.marko
```

The file `pages/home/page.marko` can resolve:

- `<app-header>`
- `<app-footer>`
- `<home-banner>`

And the file `pages/about/page.marko` can resolve:

- `<app-header>`
- `<app-footer>`
- `<team-members>`

The `home` page can't resolve `<team-members>` and the `about` page can't resolve `<home-banner>`. By using nested `tags/` directories, we've scoped our page-specific tags to their respective pages.

> [!NOTE]
> In previous versions, relative tags were discovered in `components/` directories instead of `tags/`. These directories are now used as a heuristic for [runtime interoperability](../guide/marko-5-interop.md).

### Grouping Folders

Related tags can be grouped one level deep inside a folder that is not itself a tag. The folder name organizes files on disk but never becomes part of the tag name.

```text
tags/
    menu-button.marko
    icons/
        icon-chevron.marko
        icon-plus.marko
```

This resolves `<menu-button>`, `<icon-chevron>`, and `<icon-plus>`. There is no `<icons>` tag; that folder only groups.

A few rules keep discovery predictable:

- Grouping is one level deep, so `tags/icons/outline/icon-star.marko` is not found.
- A folder that is itself a tag (it has `index.marko` or a matching `FOLDER_NAME.marko`) becomes that one tag; its other files are not crawled, so examples or helpers can sit beside it.
- `tags` and `components` folders are never grouped, preserving the nested [private tags](#installed-custom-tags) pattern.
- Dot-prefixed folders are skipped. Only a leading dot counts, so `legacy.v1` still groups.

## Installed Custom Tags

If no Local Variable or Relative Custom Tag is found, Marko checks installed tag libraries in your `node_modules`.

Packages that provide Marko Custom Tags must include a `marko.json` at the root which tells Marko where the exported tags are.

```json
/* marko.json */
{
  "exports": "./dist/tags"
}
```

This example file tells Marko to expose all Custom Tags directly under the `dist/tags/` directory to the application using your package. Tags written in TypeScript ship their types as `.d.marko.ts` files, as described in [TypeScript](./typescript.md#enabling-typescript-in-your-marko-project).

> [!TIP]
> Often a tag library will have "private tags" and "exported tags". A common way to achieve this is to have a `tags/` folder _within_ the exported `tags/` folder 🤯.
>
> For example, when exporting `dist/tags`, `dist/tags/tags/` could contain private components only available _within_ the library.

<!---->

> [!CAUTION]
> If two packages export the tag name, Marko will choose the one it finds first. To prevent collisions, tag libraries are encouraged to prefix all exported tag names, e.g. `ebay-`. If you must use tags with conflicting names, you can import by path to disambiguate.

## Supporting Files

Marko discovers [`style`](../guide/styling.md) files adjacent to the `.marko` file.

```text
foo.marko
foo.style.css
```

Here, the `<foo>` tag has associated styles.

When the file is named `index.marko` the prefix is optional. A tag in its own folder may also have a `marko-tag.json` beside it.

```text
tags/
  bar/
    index.marko
    style.css
  baz/
    index.marko
    marko-tag.json
```

Here, the `<bar>` tag has an associated `style.css` and the `<baz>` tag has an associated `marko-tag.json`.

For `style` files any extension may be used allowing for CSS preprocessors.

```text
tags/
  less/
    index.marko
    style.less
  scss/
    index.marko
    style.scss
```
