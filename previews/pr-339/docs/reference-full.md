<SYSTEM>This is the reference documentation for the Marko Language & JavaScript Framework</SYSTEM>

----------

<!-- language.md -->

# Language Reference

Marko is a superset of [well-formed](https://en.wikipedia.org/wiki/Well-formed_document) HTML.

The language makes HTML more strict while extending it with control flow and reactive data bindings. It does this by meshing JavaScript syntax features with HTML and introducing a few new syntaxes of its own. Most HTML is valid Marko but there are some important deviations.

## Syntax Legend

<div class="code-block">
<pre class="html html-ts"><code><a href="#statements">import "...";</a>
&lt;<a href="#tags">tag</a>|...<a href="#tag-parameters">params</a>|/<a href="#tag-variables">var</a> ...<a href="#attributes">attrs</a>&gt;
  <a href="#tag-content">content</a> with <a href="#dynamic-text">&#36;{placeholders}</a>
  &lt;<a href="#attribute-tags">@attr-tags</a>/&gt;
&lt;/&gt;</code></pre>
<pre class="concise concise-ts"><code><a href="#statements">import "...";</a>
<a href="#tags">tag</a>|...<a href="#tag-parameters">params</a>|/<a href="#tag-variables">var</a> ...<a href="#attributes">attrs</a>
  -- <a href="#tag-content">content</a> with <a href="#dynamic-text">&#36;{placeholders}</a>
  <a href="#attribute-tags">@attr-tag</a></code></pre>
</div>

> [!NOTE]
> Jump to the section for a syntax by clicking on it.
> The legend is not comprehensive, for more see:
>
> - [`<${dynamic}/>` tag](#dynamic-tags)
> - [Attributes](#attributes) for various attribute shorthands
> - [Tag Arguments](#tag-arguments) as an alternative to attributes
> - [Concise Mode](./concise-syntax.md)

## Template Variables

Within Marko templates a few variables are automatically made available.

### `input`

A JavaScript object globally available in every template that gives access to the [attributes](#attributes) it was provided from a [custom tag](./custom-tag.md) or the data passed in through the [top level api](./template.md).

### `$signal`

An [`AbortSignal`](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal) is available in all JavaScript statements, expressions, and blocks in a `.marko` file. The signal only exists in the browser.

It is aborted when

1. The expression is invalidated
2. The template or [tag content](#tag-content) is removed from the DOM

This is primarily to handle cleaning up side effects.

> [!CAUTION]
> `$signal` has no server equivalent. In HTML output it compiles to an expression that throws `Cannot use $signal in a server render.` An attribute value, a [`<const>`](./core-tag.md#const), or an [interpolation](#dynamic-text) that references it fails a server render.
>
> ```marko
> <const/results=fetch("/api/search", { signal: $signal })> // throws during a server render
> ```
>
> Code that needs a signal belongs where it only runs in the browser, such as a [`<script>`](./core-tag.md#script) body, a [`<lifecycle>`](./core-tag.md#lifecycle) hook, or an [event handler](./native-tag.md#event-handlers).

<!---->

> [!TIP]
> Many built-in APIs like [`addEventListener()`](https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener#signal) include the option to pass a signal for cleanup.
>
> ```marko
> <script>
>   document.addEventListener("resize", () => {
>     // this function will be automatically cleaned up
>   }, { signal: $signal })
> </script>
> ```

### `$global`

Gives access the ["render globals"](./template.md#inputglobal) provided through the [top level api](./template.md).

## Statements

Marko supports a few module scoped top level statements.

### `import`

JavaScript [`import`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/import) statements are allowed at the root of the template.

```marko
import sum from "sum"

<div data-number=sum(1, 2)></div>
```

> [!NOTE]
> This syntax is a shorthand for [`static import`](#static). For server and client specific imports, you can use [`server` and `client`](#server-and-client) statements.

#### Tag `import` shorthand

[Custom tags](./custom-tag.md) may be referenced using angle brackets in the `from` of the import, which will use Marko's [custom tag discovery logic](./custom-tag.md).

```marko
import MyTag from "<my-tag>"

<MyTag/>
```

#### Lazy Tag `import`

Tag imports may include a `load` [import attribute](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/import/with) which splits the tag into its own bundle and defers loading its JavaScript until it is needed in the browser.

```marko
import HeavyChart from "<heavy-chart>" with { load: "visible#chart" }

<div#chart>
  <HeavyChart data=input.data/>
</div>
```

See [Lazy Loading](./lazy-loading.md) for the available triggers.

### `export`

JavaScript [`export`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/export) statements are allowed at the root of the template.

```marko
export function getAnswer() {
  return 42;
}

<div>${getAnswer()}</div>
```

### `static`

Statements prefixed with `static` allow running JavaScript expressions in module scope. The statements will run when the template loaded on the server and in the browser.

```marko
static const answer = 41;
static function getAnswer() {
  return answer + 1;
}

<div data-answer=getAnswer()></div>
```

All valid javascript statements are allowed, including functions, declarations, conditions, and blocks.

```marko
static {
  console.log("this will be logged only ONE time");
  console.log("no matter how often the component is used");
  console.log("or how many requests are made to the server");
}
```

### `server` and `client`

As an alternative to [`static`](#static), statements prefixed with `server` or `client` allow arbitrary module scoped JavaScript expressions that are exclusively executed when the template is loaded in a specific environment (the server or the browser).

```marko
server console.log("on the server")

client console.log("in the browser")
```

All valid javascript statements are allowed, including functions, declarations, conditions, and blocks.

```marko
server {
  import { connectToDatabase } from './database';
  const db = connectToDatabase();

  console.log('Database connection established on server');

  // Only happens ONCE, when the application loads
  // and this component is used for the first time
  const users = await db.query('SELECT * FROM users');
  console.log(`Found ${users.length} users in the database`);
}
```

> [!TIP]
> The [`import`](#import) statement is really a shortcut for `static import`. This can be leveraged with `server` and `client` if you want a module to only be imported on one platform
>
> ```marko
> server import "./init-db"
> client import "bootstrap"
> ```

## Tags

Marko supports all native HTML/SVG/whatever tags and attributes. In addition to these, a set of useful [core tags](./core-tag.md) are provided. Each project may have its own [custom tags](./custom-tag.md), and third-party tags may be included through `node_modules`.

All of these types of tags use the same syntax:

```marko
<my-tag/>
```

`.marko` files are [automatically discovered](./custom-tag.md#custom-tag-discovery) as [custom tags](./custom-tag.md) (no need for `import`).

All tags can be [self closed](https://developer.mozilla.org/en-US/docs/Glossary/Void_element#self-closing_tags) when there is no [content](#tag-content). This means `<div/>` is valid, unlike in HTML. Additionally [`void` tags](https://developer.mozilla.org/en-US/docs/Glossary/Void_element) like `<input>` and `<br>` can be [self closed](https://developer.mozilla.org/en-US/docs/Glossary/Void_element#self-closing_tags).

In all closing tags, the tag name may be omitted.

```marko no-format
<div>Hello World</>
```

## Attributes

Attribute values are JavaScript expressions:

```marko
<my-tag str="Hello"></my-tag>
<my-tag str=`Hello ${name}`></my-tag>
<my-tag num=1 + 1></my-tag>
<my-tag date=new Date()></my-tag>
<my-tag fn=function myFn(param1) { console.log("hi") }></my-tag>
```

Almost all valid JavaScript expressions can be written as the attribute value.
Even with `<my-tag str="Hello">` the `"Hello"` string is a JavaScript string literal and not an html attribute string.

Attributes can be thought of as JavaScript objects in Marko which are passed to a tag.

> [!CAUTION]
> Values cannot contain an unenclosed `>` since it is ambiguous with the end of the tag. These expressions must use parentheses:
>
> ```marko
> <my-tag value=(1 > 2)></my-tag>
> ```
>
> A `>=` preceded by whitespace and the `=>` of an arrow function are not ambiguous and need no parentheses:
>
> ```marko
> <my-tag value=count >= 10></my-tag>
> <my-tag fn=x => x * 2></my-tag>
> ```

### Skipped Attributes

If an attribute value is `null`, `undefined` or `false` it will not be written to the html.

> [!NOTE]
> Not _all_ [falsy](https://developer.mozilla.org/en-US/docs/Glossary/Falsy) values are skipped. `0`, `NaN`, and `""` will still be written. [Dynamic text](#skipped-values) follows different rules.

### Boolean Attributes

[HTML boolean attributes](https://developer.mozilla.org/en-US/docs/Glossary/Boolean/HTML) become JavaScript booleans.

```marko
<input type="checkbox" checked>
<input type="checkbox" checked=true>
```

> [!IMPORTANT]
>
> [ARIA enumerated attributes](https://developer.mozilla.org/en-US/docs/Glossary/Enumerated#aria_enumerated_attributes) use strings instead of booleans, so make sure to pass a string.
>
> ```marko
> // ❌ WRONG: Don't do this
> <button aria-pressed=isPressed />
> // outputs <button aria-pressed=""/>
> ```
>
> ```marko
> // 👍 Correct use of aria attributes
> <button aria-pressed=isPressed && "true" />
> // outputs <button aria-pressed="true"/>
> ```

### Spread Attributes

Attributes may be dynamically included with the [spread](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Spread_syntax#spread_in_object_literals) syntax.

```marko
<my-tag ...input foo="bar"/>
```

In this case `<my-tag>` would receive the attributes as an object like `{ ...input, foo: "bar" }`.

Attributes are merged from left to right, with later spreads overriding earlier ones if there are conflicts.

On a [native tag](./native-tag.md#attribute-spreads) the spread also owns the element's attribute set, so an attribute it stops providing is removed on update.

> [!NOTE]
> The value after the `...` (like [in JavaScript](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Spread_syntax#spread_in_object_literals)) can be any valid JavaScript expression. This means it can be used to leverage shorthand property names:
>
> ```marko
> <my-tag ...{ property }/>
> ```

### Shorthand Methods

[Method definitions](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/Method_definitions) allow for a concise way to pass functions as attributes, such as event handlers.

```marko
<button onClick(e) { console.log(e.target) }>Click Me</button>
```

Native tag event handlers receive [a second argument](./native-tag.md#handler-arguments) with the element the handler was attached to.

Prefix the method with `async` to `await` inside its body.

```marko
<button async onClick() { await save() }>Save</button>
```

### Shorthand Change Handlers (Two-Way Binding)

The change handler shorthand (`:=`) provides both a value for an attribute and a change handler with the attribute's name suffixed by "Change".

The value must be an [Identifier](https://developer.mozilla.org/en-US/docs/Glossary/Identifier) or a [Property Accessor](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Property_accessors).

For [Identifiers](https://developer.mozilla.org/en-US/docs/Glossary/Identifier), the change handler desugars to a function with an assignment.

```marko
<counter value:=count/>

// desugars to

<counter value=count valueChange(newCount) { count = newCount }/>
```

For [Property Accessors](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Property_accessors), the change handler desugars to a member expression with a `Change` suffix.

```marko
<counter value:=input.count/>

// desugars to

<counter value=input.count valueChange=input.countChange/>
```

#### Refining function

The [change handler shorthand](#shorthand-change-handlers-two-way-binding) may optionally include a function that transforms the value before assignment. The function name appears between colons (`:refiningFunction:=`).

```marko
<input type="number" value:parseFloat:=num>

// desugars to

<input type="number" value=num valueChange(newValue) { num = parseFloat(newValue) }>
```

For [Property Accessors](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Property_accessors), the desugared handler is guarded so it is only installed when a change handler was provided.

```marko
<input type="number" value:parseFloat:=input.num>

// desugars to

<input type="number" value=input.num valueChange=(input.numChange && (newValue) => { input.numChange(parseFloat(newValue)) })>
```

### Shorthand `class` and `id`

[Emmet style](https://docs.emmet.io/abbreviations/syntax/#id-and-class) `class` and `id` attribute shorthands are supported.

```marko no-format
<div#foo.bar.baz/>

// same as

<div id="foo" class="bar baz"/>
```

> [!TIP]
> Interpolations are supported within a dynamic class/id.
>
> ```marko no-format
> <div.icon-${iconName}/>
> ```

### Shorthand `value`

It is common for a tag to use a single input property; therefore Marko allows a shorthand for passing an attribute named `value`. If the attribute name is omitted at the beginning of a tag, it will be passed as `value`.

```marko
<my-tag=1/>

// desugars to

<my-tag value=1/>
```

The [method shorthand](#shorthand-methods) can be combined with the value attribute to give us the _value method shorthand_.

```marko
<my-tag() {
  console.log("Hello JavaScript!");
}/>

// desugars to

<my-tag value=function () {
  console.log("Hello JavaScript!");
}/>

// Received by the child as { value() { ... } }
```

### Attribute Termination

Attributes can be terminated with a comma. This is useful in [concise mode](./concise-syntax.md#attributes-on-multiple-lines).

```marko
<my-tag a=1, b=2/>
```

> [!CAUTION]
> Sequence expressions with [comma operators](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Comma_operator) must be wrapped in parentheses
>
> ```marko
> <my-tag a=(console.log(foo), foo)/>
> ```

## Tag Content

Markup within the body of a tag is made available as the `content` property of its [`input`](#input).

```marko
<my-tag>Content</my-tag>
```

The implementation of `<my-tag>` above can write out the content by passing its `input.content` to a [dynamic tag](#dynamic-tags):

```marko
export interface Input {
  content: Marko.Body;
}

<div>
  <${input.content}/>
</div>
```

[Native tags](./native-tag.md#content) also accept content as an attribute, so the wrapper above can be written as `<div content=input.content/>`.

### Dynamic Text

Dynamic text content can be `${interpolated}` in the tag content. This uses the same syntax as [template literals](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Template_literals) in JavaScript.

```marko
export interface Input {
  name: string;
}

<div>
  Hello ${input.name}
</div>
```

> [!NOTE]
> The interpolated value is automatically escaped to avoid [XSS](https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/XSS).

#### Skipped Values

An interpolated `null`, `undefined`, `false`, `""`, `NaN` or bigint `0n` renders nothing. Every other value is coerced with string concatenation: `0` renders `0`, `true` renders `true`, an array renders its comma-joined entries. The same rules apply inside [`<html-script>` and `<html-style>`](./native-tag.md#enhanced-tags) bodies.

> [!NOTE]
> These rules differ from [skipped attributes](#skipped-attributes), which still write `NaN`, `""` and `0n`. Only `null`, `undefined` and `false` are skipped in both places.

<!---->

> [!WARNING]
> A value with no useful string form, such as a plain object, renders as `[object Object]`. Render a promise's resolved value with the [`<await>` tag](./core-tag.md#await) rather than interpolating the promise itself.

#### Unescaped Text

Prefixing the interpolation with `!` outputs the value without escaping. This is intended for markup that was already generated and sanitized elsewhere, such as compiled markdown.

```marko
export interface Input {
  articleHtml: string;
}

<article>
  $!{input.articleHtml}
</article>
```

> [!CAUTION]
> Unescaped interpolations are written into the document as-is, so untrusted values expose the page to [XSS](https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/XSS). Never use `$!{...}` with user-provided content.

## Whitespace

A run of whitespace in markup collapses to a single space. Whitespace that begins with a line break is removed entirely at the start and end of a tag's content and between two tags, so indentation stays out of the output.

```marko no-format
<p>
  Build finished in
  <strong>12s</strong> <em>from cache</em>
</p>
```

This example renders:

```html
<p>Build finished in <strong>12s</strong> <em>from cache</em></p>
```

> [!WARNING]
> A line break between two tags leaves no space between them. Keep a separating space on the same line as both tags.

Whitespace is preserved inside [`<pre>`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/pre) and inside the tags whose body is text rather than markup: [`<textarea>`](./native-tag.md#textarea), [`<script>`](./core-tag.md#script), [`<style>`](./core-tag.md#style), [`<html-script>` and `<html-style>`](./native-tag.md#enhanced-tags).

## Attribute Tags

Tags prefixed with an `@` are not rendered, but instead passed alongside attributes in [`input`](./language.md#input). Attribute tags allow for passing named or repeated [content](#tag-content) as additional attributes.

```marko
<my-layout title="Welcome">
  <@header class="foo">
    <h1>Big things are coming!</h1>
  </@header>

  <p>Lorem ipsum...</p>
</my-layout>
```

Here, `@header` is available to `<my-layout>` as `input.header`. The `class` attribute from `@header` is in `input.header.class` and its content is in `input.header.content`.

The full [input](./language.md#input) object provided to `<my-tag>` in this example would look like:

```js
// a representation of `input` received by `my-layout.marko` (from the previous code snippet)
{
  title: "Welcome",
  header: {
    class: "foo",
    content: /* <h1>Big things are coming!</h1> */,
  },
  content: /* <p>Lorem ipsum...</p> */,
}
```

The implementation of `my-layout.marko` might look like

```marko
export interface Input {
  title: string;
  header: Marko.AttrTag<{
    class: string;
    content: Marko.Body;
  }>;
  content: Marko.Body;
}

<!doctype html>
<html>
  <head>
    <title>${input.title}</title>
  </head>
  <body>
    <header
      // use the class from `@header`
      class=input.header.class
    >
      <img src="./logo.svg" alt="...">
      // render the content of `@header`
      <${input.header.content}/>
    </header>

    <main>
      // render the main tag content
      <${input.content}/>
    </main>

    <footer>
      Copyright ♾️
    </footer>
  </body>
</html>
```

> [!NOTE]
> Control flow tags ([`<if>`](./core-tag.md#if--else) and [`<for>`](./core-tag.md#for)) cannot contain attribute tags themselves, and instead are used for [dynamically creating attribute tags](#conditional-attribute-tags).

### Nested Attribute tags

Attribute tags may be nested in other attribute tags. A nested attribute tag becomes a property on its parent attribute tag, alongside the parent's own attributes.

```marko
<my-tag>
  <@a value=1>
    <@b value=2/>
  </>
</>
```

Would provide the following as input

```js
{
  a: {
    value: 1,
    b: { value: 2 }
  }
}
```

### Repeated Attribute Tags

When multiple attribute tags share a name, all instances may be consumed using the [iterable protocol](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Iteration_protocols#the_iterable_protocol).

```marko
<my-menu>
  <@item value="foo">
    Foo Item
  </@item>

  <@item value="bar">
    Bar Item
  </@item>
</my-menu>
```

This example uses two `<@item>` tags, but `<my-menu>` receives only a single `item` attribute.

```js
{
  item: {
    value: "foo",
    content: /* Foo Item */,
    [Symbol.iterator]() {
      // Not the exact implementation, but essentially this is what the function contains
      yield* [
        { value: "foo", content: /* Foo Item */ },
        { value: "bar", content: /* Bar Item */ }
      ];
    }
  }
}
```

The other `<@item>` tags are reached through the iterator. The most common way to do so is with a [for tag](./core-tag.md#for) or one of JavaScript's [syntaxes for iterables](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Iteration_protocols#syntaxes_expecting_iterables).

```marko
/* my-menu.marko */
export interface Input {
  item?: Marko.AttrTag<{
    value: string;
    content: Marko.Body;
  }>;
}

<for|item| of=input.item>
  Value: ${item.value}
  <${item.content}/>
</for>
```

Attribute tags are generally singular by name, even when repeated. Prefer singular property names when consuming repeated attribute tags (for example, iterate `input.item` rather than `input.items`).

> [!TIP]
> If you need repeated attribute tags as a list, it is a common pattern to spread into an array with a [`<const>` tag](./core-tag.md#const)
>
> ```marko
> export interface Input {
>   item?: Marko.AttrTag<{}>;
> }
>
> <const/items=[...input.item || []]>
>
> <div>${items.length}</div>
> ```

### Conditional Attribute Tags

Attribute tags are generally provided directly to their immediate parent. The exception to this is control flow tags ([`<if>`](./core-tag.md#if--else) and [`<for>`](./core-tag.md#for)), which are used to dynamically apply attribute tags.

```marko
<my-message>
  <if=welcome>
    <@title>Hello</>
  </if>
  <else>
    <@title>Good Bye</>
  </else>
</my-message>
```

In this case, the `@title` received by `<my-message>` depends on `welcome`.

```marko
<my-select>
  <@option>None</@option>

  <for|opt| of=["a", "b", "c"]>
    <@option>${opt}</>
  </for>
</my-select>
```

Here, `<my-select>` unconditionally receives the first `@option`, and also all of the `@option` tags applied by the `<for>` loop.

> [!NOTE]
> You can't mix [attribute tags](#attribute-tags) with default [content](#tag-content) while inside a [control flow tag](./core-tag.md#if--else).

## Tag Variables

Tag variables expose a value from a tag to be used within a template (from a custom tag, the variable is taken from its [`<return>`](./core-tag.md#return)). These variables are not _quite_ like JavaScript variables, as they are used to power [Marko's compiled reactivity](./reactivity.md).

Tag Variables use a `/` followed by a valid JavaScript [identifier](https://developer.mozilla.org/en-US/docs/Glossary/Identifier) or [destructure assignment pattern](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Destructuring_assignment) after the tag name.

```marko
<my-tag/foo/>
<my-other-tag/{ bar, baz }/>

<div>`my-tag` returned ${foo}</div>
<div>`my-other-tag` returned an object containing ${bar} and ${baz}</div>
```

Native tags have an implicitly returned tag variable that contains a reference to the element.

```marko
<div/myDiv/>

<script>
  myDiv().innerHTML = "Hello";
</script>
```

In this case `myDiv` will be a variable which can be called to get the `myDiv` element in the browser.

Using the [core `<return>` tag](./core-tag.md#return), any custom tag can return a value into it's parents scope as a tag variable.

### Tag Var Scope

Tag variables are automatically [hoisted](https://developer.mozilla.org/en-US/docs/Glossary/Hoisting), so a variable declared deep in the tree is in scope everywhere in the template except in [module statements](#statements).

```marko
<form>
  <input/myInput/>
</form>

<script>
  // still available even though it's nested in another tag.
  console.log(myInput())
</script>
```

Hoisting determines where a tag variable may be referenced, not when its value may be read. A hoisted read, including an [element reference](./native-tag.md#element-references), belongs in code that runs after render, such as a [`<script>`](./core-tag.md#script) body, a [`<lifecycle>`](./core-tag.md#lifecycle) hook, or an [event handler](./native-tag.md#event-handlers).

> [!WARNING]
> An attribute value, a [`<const>`](./core-tag.md#const), or an [interpolation](#dynamic-text) is evaluated during the render, before a hoisted value may be read.
>
> ```marko
> // ❌ (INCORRECT) `myInput` is read while the template renders
> <div>${myInput().value}</div>
> ```

### Repeated Tag Vars

When a tag variable is referenced in a hoisted context, it also implements the [iterable protocol](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Iteration_protocols#the_iterable_protocol). This enables access to a list of variables in loops or other nested scope.

```marko
<for until=10>
  <div/$el/>
</for>

<script>
  // access the first element with a getter
  $el().style.color = "red";

  // access other elements using the built-in `[Symbol.iterator]`
  let i = 0;
  for (const el of $el) {
    el.innerHTML = i++;
  }
</script>
```

## Tag Parameters

While rendering [content](#tag-content), child may pass information _back_ to its parent using tag parameters.

```marko
/* child.marko */
export interface Input {
  content: Marko.Body<[{ number: number }]>;
}

<div>
  <${input.content} number=1337 />
</div>
```

```marko
/* parent.marko */
<child|params|>
  Rendered with ${params.number} as the `number=` attribute.
</child>
```

This example results in the following HTML:

```html
<div>Rendered with 1337 as the `number=` attribute</div>
```

The `|parameters|` are enclosed in pipes after a tag name, and act functionally like [JavaScript function parameters](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions#function_parameters) within which the first parameter is an object containing all attributes passed from the child component.

> [!TIP]
> Parameters include all features of the [JavaScript function parameters syntax](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions#function_parameters), so feel free to destructure.
>
> ```marko
> <child|{ number }|>
>   Rendered with ${number} as the `number=` attribute.
> </child>
> ```

### Tag Arguments

Multiple [tag parameters](#tag-parameters) may be provided to the content by using the Tag Arguments syntax, which uses the JavaScript `(...args)` syntax after the tag name.

```marko
export interface Input {
  content: Marko.Body<[number, number, number]>;
}

<${input.content}(1, 2, 3)/>
```

This example passes three arguments back to its parent.

```marko
<my-tag|a, b, c|>
  Sum ${a + b + c}
</my-tag>

// spreads work also!
<my-tag|...all|>
  Sum ${all.reduce((a, b) => a + b, 0)}
</my-tag>
```

> [!WARNING]
> Tag content may use attributes _or_ arguments, but not both at once.
>
> ```marko
> <my-tag a=1 b=2 c=3 />
> // identical to
> <my-tag({ a: 1, b: 2, c: 3 })/>
> ```

### Tag Param Scope

Tag parameters are scoped to the [tag content](#tag-content) only.
This means you cannot access the tag parameters outside the body of the tag.

> [!CAUTION]
> Tag parameters cannot be accessed by [attribute tags](#attribute-tags) since they are evaluated as attributes.

## Doctype

A [doctype](https://developer.mozilla.org/en-US/docs/Glossary/Doctype) is written into the HTML output exactly as authored, so a page template declares one the same way an HTML file does.

```marko
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
  </head>
  <body>
    <status-board/>
  </body>
</html>
```

The doctype applies to the document as a whole, so it belongs in the template that renders the entire page.

## Comments

Both [HTML](https://developer.mozilla.org/en-US/docs/Web/HTML/Comments) and [JavaScript](https://developer.mozilla.org/en-US/docs/Web/API/Comment) comments are supported.

```marko
<div>
  <!-- html comments -->
  // JavaScript line comments
  /** JavaScript block comments */
</div>
```

> [!NOTE]
> Comments are ignored completely. To include a literal HTML comment in the output, use the [`<html-comment>` core tag](./core-tag.md#html-comment).

## Dynamic Tags

In place of the tag name, an `${interpolation}` may be used to dynamically output a [native tag](./native-tag.md), [custom tag](./custom-tag.md), or [tag content](#tag-content).

With a dynamic tag the closing tag should be `</>`, or if there is no [content](#tag-content) the tag may be self-closed.

### Dynamic Native Tags

When the value of the dynamic tag name is a string,

```marko
export interface Input {
  headingSize: 1 | 2 | 3 | 4 | 5 | 6;
}

// Dynamically output a native tag.
<${"h" + input.headingSize}>Hello!</>
```

> [!CAUTION]
> A string tag name is written into the document as-is, so untrusted values expose the page to [XSS](https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/XSS). Never use user-provided content as a dynamic tag name.

### Dynamic Custom Tags

```marko
// Dynamically output a custom tag.
import MyTagA from "<my-tag-a>"
import MyTagB from "<my-tag-b>"
<${Math.random() > 0.5 ? MyTagA : MyTagB}/>
```

> [!CAUTION]
> Strings will _always_ render native tags. When rendering a custom tag, you must have a reference to it. The following is _not_ equivalent to the above example, since Marko would output a native HTML element (as if you called `document.createElement("my-tag-a")`).
>
> ```marko
> <${Math.random() > 0.5 ? "my-tag-a" : "my-tag-b"}/>
> ```

<!---->

> [!NOTE]
> If an object is provided with a `content` property, the `content` value will become the dynamic tag name. This is how the [define](./core-tag.md#define) tag works under the hood 🤯.
>
> ```marko
> <define/message>
>   Hello World
> </define>
> <${message}/>
> ```
>
> Although in this case you should prefer a [PascalCase](#pascalcase-variables) `<Message>` tag instead.

### Conditional Parent Tags

When a dynamic tag name is [falsy](https://developer.mozilla.org/en-US/docs/Glossary/Falsy) it will output the tag's [content](#tag-content) only. This is useful for conditional parenting and fallback content.

```marko
export interface Input {
  href: string;
}

// Only wrap the text with an anchor when we have an `input.href`.
<${input.href && "a"} href=input.href>Hello World</>
```

### PascalCase Variables

Local variable names that start with an upper case letter (`PascalCase`) can also be used as tag names without the explicit dynamic tag syntax. This is useful for referencing an imported custom tag or with the [`<define>` tag](./core-tag.md#define).

```marko
import MyTag from "./my-tag.marko"

<MyTag/>
```

This is equivalent to

```marko
import MyTag from "./my-tag.marko"

<${MyTag}/>
```

> [!WARNING]
> A dot in a tag name is the [`class` shorthand](#shorthand-class-and-id), so `<Toolbar.Undo/>` renders the tag held in `Toolbar` and passes `class="Undo"`. A property is reached with the [dynamic tag](#dynamic-tags) syntax.
>
> ```marko
> <${Toolbar.Undo}/>
> ```


----------

<!-- custom-tag.md -->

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


----------

<!-- reactivity.md -->

# Reactivity Reference

Marko's goal is to make it easy to represent performant experiences with rich client interactions. This is enabled through its **reactivity system**. The reactive system is how Marko determines what needs to update and when.

The core of Marko's reactive system is [the `<let>` tag](./core-tag.md#let).

## Reactive Variables

In Marko, [Tag Variables](./language.md#tag-variables), [Tag Parameters](./language.md#tag-parameters), and [`input`](./language.md#input) are all reactive. This means they are tracked by the Marko compiler and when these values are caused to update any dependent [render expressions](#render-expressions) are also updated.

## Render Expressions

Any expression within a `.marko` template that references a [reactive variable](#reactive-variables) is considered reactive and will be updated alongside that variable.

These reactive expressions may exist throughout the template in [attributes](./language.md#attributes), [dynamic text](./language.md#dynamic-text), [dynamic tag names](./language.md#dynamic-tags), and [script content](./core-tag.md#script).

> [!NOTE]
> All JavaScript expressions within the Marko template may be reactive with the exception of
> [static statements](./language.md#static) (including [`import`](./language.md#import), [`export`](./language.md#export), [`static`](./language.md#static), [`server` and `client`](./language.md#server-and-client)) which are evaluated _once_ when the template is loaded.

```marko
<let/count=0>

<button onClick() { count++ }>
  Current: ${count}
</button>
```

Here, a `count` Tag Variable is mutated by a button click. Because the text content of the button references `count`, it is automatically kept in sync with the new value.

> [!CAUTION]
> In some cases Marko may cause some expressions to evaluate together. This is why [render expressions](#render-expressions) should be pure.

<!---->

> [!TIP]
> Marko is a **compiled language**, and its reactive graph is discovered at compile time instead of during runtime. This is in contrast with many of the other leading approaches, such as [Signals in SolidJS](https://docs.solidjs.com/advanced-concepts/fine-grained-reactivity) and [Hooks in React](https://react.dev/reference/react/hooks).

## Scheduling Updates

Marko automatically batches work to ensure optimal performance. Any time a [reactive variable](#reactive-variables) is changed, its update is queued to ensure that multiple changes will be applied efficiently together.

This update queue is typically scheduled after a [microtask](https://developer.mozilla.org/en-US/docs/Web/API/HTML_DOM_API/Microtask_guide).

If additional updates are scheduled after the queue is consumed but _before the update is painted_, they are deferred until the next frame. This accomplishes a few things:

- Content ready to display to the user is not blocked.
- It is not possible to lock up the application in an infinite update loop.
- The update loop can be used to power animations (although CSS [Animations](https://developer.mozilla.org/en-US/docs/Web/CSS/animation) & [Transitions](https://developer.mozilla.org/en-US/docs/Web/CSS/transition)/ JS [Web Animations API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API) are preferred in most cases).

### Stale Derived Values

Assigning a [`<let>`](./core-tag.md#let) writes the new value into scope immediately, so the tag variable reads back the new value on the next line. Everything derived from it, including [`<const>`](./core-tag.md#const) tag variables and the rendered output, is recomputed only when the queue is flushed, so for the remainder of the handler those values are still the ones computed from the previous state.

```marko
<let/quantity=1>
<const/subtotal=quantity * input.unitPrice>

<button onClick() {
  quantity++;

  // `quantity` is already the new value, so the reported total is
  // recomputed from it rather than read from `subtotal`.
  input.onQuantityChange(quantity, quantity * input.unitPrice);
}>
  Add one
</button>

<output>${subtotal}</output>
```

> [!WARNING]
> Passing `subtotal` here would report the total for the previous `quantity`. Reading the rendered total back out of the DOM has the same problem, since the DOM has not been updated yet.


----------

<!-- core-tag.md -->

# Core Tags

## `<if>` / `<else>`

The `<if>` and `<else>` control flow tags are used to conditionally display content or apply [attribute tags](./language.md#attribute-tags).

An `<if>` is applied when its `value=` attribute ([shorthand used below](./language.md#shorthand-value)) is [truthy](https://developer.mozilla.org/en-US/docs/Glossary/Truthy) and may be followed by an `<else>`.

The `<else>` tag may have its own condition as an `if=` attribute.
When it has a condition, the condition is checked before the `<else>` is applied and another `<else>` may follow.

Expressions in the if/else chain are evaluated in order.

```marko
<if=EXPRESSION>
  Body A
</if>
<else if=ANOTHER_EXPRESSION>
  Body B
</else>
<else>
  Body C
</else>
```

> [!TIP]
> The content of an `<if>` is discarded when its condition stops matching, and rebuilt with fresh state when it matches again. To toggle the visibility of content while preserving its state, use [`<show>`](#show).

## `<show>`

The `<show>` tag toggles whether its [content](./language.md#tag-content) is displayed. The content is displayed when the `value=` attribute ([shorthand used below](./language.md#shorthand-value)) is [truthy](https://developer.mozilla.org/en-US/docs/Glossary/Truthy) and hidden otherwise.

```marko
<show=EXPRESSION>
  Body
</show>
```

Unlike [`<if>`](#if--else), the content of a `<show>` is always rendered and stays mounted. The value only controls whether the content's nodes are in the document, so state within the content, including [tag variables](./language.md#tag-variables), form values, and the DOM nodes themselves, persists across toggles.

```marko
<let/showFilters=false>

<button onClick() { showFilters = !showFilters }>
  Filters
</button>

<show=showFilters>
  <input type="search" name="brand" placeholder="Brand">
  <select name="condition">
    <option>New</option>
    <option>Used</option>
  </select>
</show>
```

Collapsing this filter panel keeps whatever was typed and selected, and reopening it picks up exactly where things were left. With an `<if>` in its place, the inputs would be discarded when hidden and recreated empty when displayed again.

Since the content always exists exactly once, the compiler builds it directly into the surrounding template rather than splitting it into a conditional branch. This also changes what a stateful condition ships to the browser: an `<if>` whose condition can change client side must bundle its content so the branch can be rendered from scratch, but a changing `<show>` value never requires the content's template, only a small helper that moves the already rendered nodes. When the value is statically known, the tag compiles to plain markup with no runtime at all.

> [!TIP]
> Prefer `<show>` for content that toggles often, holds state worth keeping (form fields, stateful components, or an expensive-to-initialize [`<lifecycle>`](#lifecycle) widget, which mounts once and survives toggles), or is bulky markup that should not have to ship to the browser just to be toggled. Prefer [`<if>`](#if--else) when hidden content should not render at all, such as content that is costly to create, rarely revealed, or should not be present in the server rendered HTML.

<!---->

> [!NOTE]
> Hidden content still renders on the server and is sent to the browser inside a wrapper element with the [`hidden` attribute](https://developer.mozilla.org/en-US/docs/Web/HTML/Global_attributes/hidden), which allows it to resume without re-rendering. Once the value changes in the browser, hidden content is instead detached from the document entirely. Because hiding removes the content's nodes from the document rather than hiding them with CSS, transient state such as focus and text selection does not survive being hidden.

The `<show>` tag requires [content](./language.md#tag-content) and accepts only the `value=` attribute. It has no `<else>` counterpart, and unlike `<if>` it cannot be used to apply [attribute tags](./language.md#attribute-tags).

## `<for>`

The `<for>` control flow tag allows for writing content or applying [attribute tags](./language.md#attribute-tags) while iterating. Its [content](./language.md#tag-content) has access to information about each iteration through the [Tag Parameters](./language.md#tag-parameters).

The `<for>` tag can iterate over:

- Arrays and [Iterables](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Iteration_protocols#the_iterable_protocol) with the `of=` attribute

  ```marko
  <for|item, index| of=["a", "b", "c"]>
    ${index}: ${item}
  </for>
  ```

- Object properties and values with the `in=` attribute

  ```marko
  <for|key, value| in={a: 1, b: 2, c: 3}>
    ${key}: ${value}
  </for>
  ```

- **Exclusive** ranges of numbers with the `until=`, `from=`, and `step=` attributes

  ```marko
  <for|num| until=5>${num}</for>
  // 0 1 2 3 4

  <for|num| from=3 until=7>${num}</for>
  // 3 4 5 6

  <for|num| from=2 until=10 step=2>${num}</for>
  // 2 4 6 8
  ```

- **Inclusive** ranges of numbers with the `to=`, `from=`, and `step=` attributes

  ```marko
  <for|num| to=5>${num}</for>
  // 0 1 2 3 4 5

  <for|num| from=3 to=7>${num}</for>
  // 3 4 5 6 7

  <for|num| from=2 to=10 step=2>${num}</for>
  // 2 4 6 8 10
  ```

The `step=` attribute may be negative, counting down from a larger `from=`, or fractional.

```marko
<for|num| from=10 to=0 step=-5>${num}</for>
// 10 5 0

<for|num| from=0 to=1 step=0.25>${num}</for>
// 0 0.25 0.5 0.75 1
```

A nullish `of=` or `in=` renders nothing, so an optional value such as a [repeated attribute tag](./language.md#repeated-attribute-tags) may be iterated directly.

The `<for>` tag has a `by=` attribute which helps preserve state while reordering content within the loop. The value should be a function (which receives the same parameters as the loop itself) that is used to give each iteration a unique key.

```marko
<for|user| of=users by=user => user.id>
  ${user.firstName} ${user.lastName}
</for>
```

The `by=` attribute above keys each iteration by its `user.id` property.

Additionally, when using the `of=` attribute, `by=` may be a string. This will key the items by the corresponding property on each item.

This means the previous example can simplified to:

```marko
<for|user| of=users by="id">
  ${user.firstName} ${user.lastName}
</for>
```

Each key must be a string or a number, and must be unique within a single loop. An object item is keyed by a stable identifier it carries, such as the `id` above.

> [!WARNING]
> The `by=` attribute keys a `<for>` that renders [content](./language.md#tag-content). Including it on a `<for>` that [applies attribute tags](./language.md#conditional-attribute-tags) is a compile error.

## `<let>`

The `<let>` tag introduces mutable state through its [Tag Variable](./language.md#tag-variables).

```marko
<let/x=1>
```

The `value=` attribute (usually with a [shorthand](./language.md#shorthand-value)) provides an initial value for its state.

When a tag variable is updated, everywhere it is used also re-runs. This is the core of Marko's reactive system.

```marko
<let/count=1>

<button onClick() { count++ }>
  Current count: ${count}
</button>
```

In this template, `count` is incremented when the button is clicked. Since `count` is a [Tag Variable](./language.md#tag-variables), it will cause any downstream expression (in this case the text in the button) to be updated every time it changes.

> [!NOTE]
> The `<let>` tag is not reactive to changes in its `value=` attribute unless it is [controllable](#controllable-let). Its tag variable updates only through direct assignment or its change handler.
>
> ```marko
> export interface Input {
>   initialCount: number;
> }
>
> <let/count=input.initialCount>
> <p>Count: ${count}</p>
> <p>Input Count: ${input.initialCount}</p>
> ```
>
> Here, even if `input.initialCount` changes, `count` remains at its initial value.

### Controllable Let

The `<let>` tag can be made **controllable** using its `valueChange=` attribute, similarly to [native tag change handlers](./native-tag.md#change-handlers). This enables interception and transformation of state changes, or synchronization of state between parent and child components.

```marko
<let/value="HELLO">
<let/controlled_value=value valueChange(newValue) { value = newValue.toUpperCase() }>
```

In this example:

1. `value` holds the base state with an initial value of "HELLO"
2. `controlled_value` reflects the value of `value`, but its `valueChange` handler ensures all updates are uppercase
3. Any changes to `controlled_value` are intercepted, transformed to uppercase, and stored in `value`

A more common use case is creating state that can be optionally controlled by a parent component:

```marko
/* counter.marko */
export interface Input {
  count: number;
  countChange?: (count: number) => void;
}

<let/count:=input.count>

<button onClick() { count++ }>
  Clicked ${count} times
</button>
```

This creates two possible behaviors:

1. **Uncontrolled**: If the parent only provides `count=`, the child maintains its own state:

   ```marko
   <counter count=0/>
   ```

2. **Controlled**: If the parent provides both `count=` and `countChange=`, the parent takes control of the state:

   ```marko
   <let/count=0>
   <counter count:=count/>
   <button onClick() { count = 0 }>
     Reset
   </button>
   ```

## `<const>`

The `<const>` tag exposes its `value=` attribute (usually with a [shorthand](./language.md#shorthand-value)) through its [Tag Variable](./language.md#tag-variables).

Extending the [`<let>`](#let) example we could derive data from the `count` state like so:

```marko
<let/count=1>
<const/doubleCount=count * 2>

<button onClick() { count++ }>
  Current count: ${count}
  And the double is ${doubleCount}
</button>
```

Because updates are queued, reassigning `count` does not recompute `doubleCount` until the queue is flushed. Reading `doubleCount` inside the handler yields the value computed from the previous `count`, as described in [Stale Derived Values](./reactivity.md#stale-derived-values).

> [!NOTE]
> The `<const>` tag is locally scoped and will be initialized for every instance of a component. If your goal is to expose a program wide constant, you should use [`static const`](./language.md#static) instead.

<!---->

> [!TIP]
> The implementation of the [`<const>`](#const) tag is conceptually identical to [`<return>`](#return)ing its `input.value`. 🤯
>
> ```marko
> /* const.marko */
> export interface Input<T> {
>   value: T;
> }
>
> <return=input.value>
> ```

## `<return>`

The `<return>` tag allows any [custom tag](./custom-tag.md) to expose a [Tag Variable](./language.md#tag-variables).

The `value=` attribute (usually expressed via the [shorthand](./language.md#shorthand-value)) is made available as the tag variable of the template.

```marko
/* answer.marko */
<return=42>
```

The return value may then be used in the parent template:

```marko
<answer/value/>

<div>${value}</div>
```

> [!WARNING]
> A template or [tag content](./language.md#tag-content) holds at most one `<return>`, at its top level. A value that varies is expressed within `value=` rather than by nesting a `<return>` under [`<if>`](#if--else) or [`<for>`](#for).

### Assignable Return Value

By default, an exposed variable can not be assigned a value. Value assignment may be enabled with the `valueChange=` attribute on the `<return>`.

If a `valueChange=` attribute is provided, it is called whenever the tag variable is assigned a value.

```marko
/* uppercase.marko */
export interface Input {
  value: string;
}

<let/value = input.value.toUpperCase()>

<return=value valueChange(newValue) {
  value = newValue.toUpperCase();
}/>
```

In the above example, the exposed tag variable is initialized to an UPPERCASE version of `input.value` and when new values are assigned it will first UPPERCASE the value before storing it in state.

```marko
<uppercase/value=""/>
<input onInput(e) { value = e.target.value }/>
<div>${value}</div> // value is always transformed to uppercase
```

### Content Return

[Tag content](./language.md#tag-content) may hold its own `<return>`, which is read through a [tag variable](./language.md#tag-variables) on the tag that renders that content.

A [`<define>`](#define) can hold state alongside its markup and expose it where the snippet is rendered.

```marko
<define/ZoomControls>
  <let/level=1>
  <button onClick() { level = Math.max(0.5, level - 0.25) }>Zoom out</button>
  <button onClick() { level = Math.min(3, level + 0.25) }>Zoom in</button>
  <return=level/>
</define>

<ZoomControls/zoom/>
<img alt="Floor plan" src="/blueprint.png" style=`scale: ${zoom}`>
```

Content received by a [custom tag](./custom-tag.md) is read the same way. The second type argument of [`Marko.Body`](./typescript.md#typing-content) declares the attributes of the `<return>`, so the tag variable is typed by its `value`.

```marko
/* char-limit.marko */
export interface Input {
  max: number;
  content: Marko.Body<[], { value: string }>;
}

<${input.content}/entry/>
<small>${input.max - entry.length} characters left</small>
```

```marko
/* index.marko */
<char-limit max=140>
  <let/bio="">
  <return=bio/>
  <textarea value:=bio/>
</char-limit>
```

## `<script>`

The `<script>` tag has special behavior in Marko.

The content of a `<script>` tag is executed first when the template has finished rendering and is mounted in the browser.
It will also be executed _again_ after any [Tag Variable](./language.md#tag-variables) or [Tag Parameter](./language.md#tag-parameters) it references has changed.
It always runs after the DOM has updated, including the DOM of child tags. The order between scripts (and [`<lifecycle>`](#lifecycle) handlers) is not guaranteed.

```marko
<let/count=1>
<button/myButton onClick() { count++ }>
  Current count: ${count}
</button>

<script>
  // Runs in the browser for each instance of this tag.
  // Also runs when either `myButton` or `count` updates
  console.log("clicked", myButton(), count, "times");
</script>
```

Often the `<script>` tag is coupled with the [`$signal` api](./language.md#signal) to apply some side effect, and cleanup afterward.

```marko
<script>
  const intervalId = setInterval(() => {
    console.log("time", Date.now());
  }, 1000);

  $signal.onabort = () => clearInterval(intervalId);
</script>
```

### Function Value

The effect may also be supplied through the `value=` attribute, usually written with the `=` shorthand. The function receives no arguments and re-runs under the same conditions as a body.

```marko
<video/clip src=input.src controls/>

<script=() => (clip().muted = input.muted)/>
```

A function declared elsewhere, such as a [`<const>`](#const), may be referenced directly.

```marko
<const/remember() {
  sessionStorage.setItem("sidebar", input.collapsed);
}>

<script=remember/>
```

### Await

An `await` in a `<script>` body compiles it to an async function. The effect starts that function and returns at the first `await`, so other effects run without waiting for it.

```marko
<img/photo>
<script>
  const signal = $signal;
  photo().src = input.src;
  await photo().decode();
  if (!signal.aborted) photo().classList.add("loaded");
</script>
```

> [!WARNING]
> Each [`$signal`](./language.md#signal) reference resolves to the current run's signal, so after an `await` it may no longer belong to the suspended body. Capture it in a local before awaiting.

<!---->

> [!TIP]
> There are very few cases where you should be using a _real_ `<script>` tag, but if you absolutely need it you can use the [`<html-script>`](#html-script--html-style) fallback.

## `<style>`

The `<style>` tag has special behavior in Marko. No matter how many times a component renders, its styles are only loaded once.

```marko
<style>
  /* Bundled and loaded once */
  body {
    color: green;
  }
</style>
```

The `<style>` may include a file extension to enable css preprocessors such as [scss](https://sass-lang.com/documentation/syntax/#scss) and [less](https://lesscss.org/).

```marko
<style.scss>
  $primary-color: green;

  .fancy-scss {
    color: $primary-color;
  }
</style>

<div class="fancy-scss">Hello!</div>

<style.less>
  @primary-color: blue;

  .fancy-less {
    color: @primary-color;
  }
</style>

<div class="fancy-less">Hello!</div>
```

If the `<style>` tag has a [Tag Variable](./language.md#tag-variables), it leverages [CSS Modules](https://github.com/css-modules/css-modules) to expose its classes as an object.

```marko
<style/styles>
  .foo { border: 1px solid red }
  .bar { color: green }
</style>

<div class=styles.foo />
<div class=[styles.foo, styles.bar] />
<div class={ [styles.bar]: true } />
<div.${styles.foo} />
```

### Dynamic Values

The `<style>` tag also supports dynamic values, written as `${...}` interpolations.

```marko
<style>
  .toast {
    border-color: ${input.tone};
    animation-duration: calc(${input.delay} * 1ms);
  }
</style>

<div class="toast">Saved!</div>
```

The stylesheet itself remains fully static. The compiler replaces each interpolation with a reference to a [CSS custom property](https://developer.mozilla.org/en-US/docs/Web/CSS/--*) and extracts the css into the bundle as usual. At runtime a small `<style>` element is rendered in place of the tag, assigning the custom property values to the elements after it. When state referenced by an interpolation changes, only the custom property values update.

> [!NOTE]
> Dynamic values only apply to elements rendered after the `<style>` tag, so it must be placed above the content it styles. The compiler warns when renderable content precedes the tag.

Dynamic values are escaped, so arbitrary user input cannot break out of the stylesheet.

Because custom properties only resolve where css expects a declaration value, interpolations cannot appear in selectors, at-rule preludes, property names, or quoted strings. The compiler reports an error in these positions.

A unit also cannot be written directly against an interpolation (`${size}px` would produce invalid css, since css does not re-tokenize the substituted value). Include the unit in the value itself, or multiply by one unit with `calc()`:

```marko
<style>
  .dropzone {
    /* The value resolves to complete css, e.g. "2px dashed teal" */
    outline: ${input.outline};
    /* Or multiply a unitless number by one unit */
    outline-offset: calc(${input.offset} * 1px);
  }
</style>

<div class="dropzone">Drop files here</div>
```

> [!TIP]
> There are very few cases where you should be using a _real_ inline `<style>` tag but if needed you can use the fallback [`<html-style>`](#html-script--html-style) tag.

## `<define>`

The `<define>` tag is primarily used to create reusable snippets of markup that can be shared across the template.

```marko
<define/MyTag|input: { name: string }| foo=1>
  <span>Hello ${input.name}</span>
</>

<MyTag name="HTML"/>
<MyTag name="Marko"/>

<div>${MyTag.foo}</div>
```

The [Tag Variable](./language.md#tag-variables) reflects the attributes the `<define>` tag was provided (including the [content](./language.md#tag-content)). A `<return>` in the body is exposed separately, at the tag that renders the snippet (see [Content Return](#content-return)).

> [!TIP]
> The implementation of the `<define>` tag above is conceptually identical to [`<return>`](#return)ing its `input`. 🤯
>
> ```marko
> /* define.marko */
> export type Input<T> = T;
> <return=input>
> ```

## `<lifecycle>`

The `<lifecycle>` tag is used to synchronize side-effects from imperative client APIs.

```marko
<lifecycle
  onMount() {
    // Called once this tag is attached to the dom, and never again.
  }
  onUpdate() {
    // Called every time a value read by any of this tag's attributes changes.
  }
  onDestroy() {
    // Called once this tag is removed from the dom.
  }
/>
```

A change to any value the tag's attributes read calls `onUpdate`, including values read inside `onMount`, `onDestroy`, and the functions they create. Attributes are reassigned onto `this` before each `onUpdate`, so a value passed as an attribute stays current for the callbacks `onMount` registers, while `onUpdate` applies it to the instance.

```marko
client import { createEditor } from "code-editor";

<let/readOnly=false>
<div/host/>
<lifecycle
  readOnly=readOnly
  onMount() {
    const editor = createEditor(host());
    editor.on("beforeinput", (event) => {
      if (this.readOnly) event.preventDefault();
    });
    return { editor };
  }
  onUpdate() {
    this.editor.setReadOnly(this.readOnly);
  }
  onDestroy() {
    this.editor.destroy();
  }
/>
```

The `this` is consistent across the lifetime of the `<lifecycle>` tag. It contains all attributes of the tag, plus any properties in the object returned from `onMount`. Returning from `onMount` is the way to keep instances of imperative APIs around for the other handlers, and their types are inferred automatically.

```marko
client import { WorldMap } from "world-map-api";

<let/latitude = 0>
<let/longitude = 0>
<div/container/>
<lifecycle
  onMount() {
    return { map: new WorldMap(container(), { latitude, longitude }) };
  }
  onUpdate() {
    this.map.setCoords(latitude, longitude);
  }
  onDestroy() {
    this.map.destroy();
  }
/>
```

> [!WARNING]
> Attributes of the `<lifecycle>` tag are reassigned onto `this` on every update, so `onMount` must not overwrite existing properties, whether by assignment or from its returned object. In development, doing so throws an error.

`this` may also be extended by direct assignment, providing the extra properties as an explicit type argument.

```marko
client import { BarChart } from "bar-chart";

<canvas/canvas/>
<lifecycle<{ chart?: BarChart }>
  onMount() {
    this.chart = new BarChart(canvas());
  }
  onDestroy() {
    this.chart?.destroy();
  }
/>
```

## `<id>`

The `<id>` tag exposes a [Tag Variable](./language.md#tag-variables) with a short unique id string (compatible with [`id=` and aria attributes](https://developer.mozilla.org/en-US/docs/Web/HTML/Global_attributes/id)).

```marko
<id/cheeseId/>
<label for=cheeseId>Do you like cheese?</label>
<input id=cheeseId type="checkbox" name="cheese">
```

The `value=` attribute is used instead of the generated id when it is a non-empty string. `null`, `false`, and `""` fall back to the generated one.

```marko
/* textbox.marko */
export interface Input {
  id?: string;
  description: string;
}

<id/id=input.id>

<input aria-describedby=id>
<span id=id>${input.description}</span>
```

## `<log>`

The `<log>` tag performs a [console.log](https://developer.mozilla.org/en-US/docs/Web/API/console/log_static) of its `value=` attribute (shown here using [the shorthand](./language.md#shorthand-value)).

The log is re-executed each time its tag variable updates.

```marko
<let/count=0>
<log=`Current count: ${count}`>
<button onClick() { count++ }>Log</button>
```

This logs `Current count: 0` on both server and client and again whenever `count` changes.

## `<debug>`

The `<debug>` tag injects a [`debugger` statement](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/debugger) within the template that will be executed once the tag renders.

```marko
export interface Input {
  stuff: any;
}

<const/{ stuff } = input>

<debug/> // Can be useful to inspect render-scoped variables with a debugger.
```

If a `value=` attribute is included, the debugger will be executed whenever it changes.

```marko
export interface Input {
  firstName: string;
  lastName: string;
}

<debug=[input.firstName, input.lastName]>
```

This debugger executes on the initial render and whenever `input.firstName` or `input.lastName` changes.

## `<await>`

The `<await>` tag unwraps the promise in its [`value=` attribute](./language.md#shorthand-value) and exposes it through a [tag parameter](./language.md#tag-parameters).

```marko
<await|user|=getUser()>
  <img src=user.avatar>
  ${user.name}
</await>
```

If this tag has a [`<try>`](#try) ancestor with a [`@placeholder`](#placeholder), the placeholder content is shown while the promise is pending.

```marko
<try>
  <div>
    <await|user|=getUser()>
      ${user.name}
    </await>
  </div>

  <@placeholder>
    Loading...
  </@placeholder>

  <@catch|err|>
    ${err.message}
  </@catch>
</try>
```

## `<try>`

The `<try>` tag is used for catching runtime errors and managing asynchronous boundaries. It has two optional [attribute tags](./language.md#attribute-tags): `@catch` and `@placeholder`.

### `@catch`

When a runtime error occurs in the [content](./language.md#tag-content) of the `<try>` or its `@placeholder` attribute tag, the content is replaced with the content of the `@catch` attribute tag. The thrown `error` is made available as the [tag parameter](./language.md#tag-parameters) of the `@catch`.

```marko
<try>
  <const/foo = { bar: { baz: 1 } }>
  ${foo.baz.bar} // 💥 boom! 👇

  <@catch|err|>
    ${err.message} // "Cannot read property `bar` of undefined"
  </@catch>
</try>
```

### `@placeholder`

The [content](./language.md#tag-content) of the `@placeholder` [attribute tag](./language.md#attribute-tags) will be displayed while an [`<await>` tag](#await) is pending inside of the content of the `<try>`.

## `<html-comment>`

By default, [html comments](./language.md#comments) are stripped from the output. The `<html-comment>` tag is used to output a literal `<!-- comment -->`.

```marko
<html-comment>Hello, view source</html-comment>
```

This tag also exposes a [tag variable](./language.md#tag-variables) which contains a getter to the reference of the [comment node](https://developer.mozilla.org/en-US/docs/Web/API/Comment) in the DOM.

```marko
<html-comment/commentNode/>

<return() {
  return commentNode().parentNode.getBoundingClientRect()
}/>
```

## `<html-script>` & `<html-style>`

The [`<script>`](./native-tag.md#script) and [`<style>`](./native-tag.md#style) tags are enhanced to enable best practices and help developers avoid common foot guns.

Though not typically needed, vanilla versions of these tags may be written via the `<html-script>` and `<html-style>` tags respectively.

> [!CAUTION]
> The `<html-*>` tags are only used for specialized use cases, and should _almost never_ be used over [`<script>`](./native-tag.md#script) or [`<style>`](./native-tag.md#style).

```marko
// Literally written out as a `<script>` html tag.
<html-script type="importmap">
  { "imports": { "square": "./module/shapes/square.js" } }
</html-script>

// Literally written out as a `<style>` html tag.
<html-style>
  @import url('https://fonts.googleapis.com/css2?family=Ubuntu&display=swap');
</html-style>
```

> [!CAUTION]
> The contents of these tags are executed as code, and interpolations are escaped only enough to keep them from closing the element, so untrusted values expose the page to [XSS](https://developer.mozilla.org/en-US/docs/Web/Security/Attacks/XSS). Never interpolate user-provided content into them.
>
> Inside [`<svg>`](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Element/svg) or [`<math>`](https://developer.mozilla.org/en-US/docs/Web/MathML/Reference/Element/math) these tags parse as markup rather than raw text, so an interpolated `<` opens a real element. Never nest them in SVG or MathML with user-provided content.


----------

<!-- native-tag.md -->

# Native Tags

Native tags are the [built-in HTML elements](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements). In Marko they behave like standard HTML with a few ergonomic enhancements.

## Element References

All native tags expose a [Tag Variable](./language.md#tag-variables) that provides a getter to the reference of the DOM node.

```marko
<div/ref/>

<script>
  ref().innerHTML = "Hello World"
</script>
```

> [!CAUTION]
> The DOM node exists only in the browser, and the getter is readable only from code that runs after render, such as a [`<script>`](./core-tag.md#script) body, a [`<lifecycle>`](./core-tag.md#lifecycle) hook, or an [event handler](#event-handlers). An attribute value, a [`<const>`](./core-tag.md#const), or an [interpolation](./language.md#dynamic-text) is evaluated earlier in the render.

## Enhanced Attributes

### `class=`

In addition to strings, Marko supports passing arrays and objects to the `class=` attribute.

```marko
// string
<div class="a c"/>

// object
<div class={ a: true, b: false, c: true }/>

// array
<div class=["a", null, { c: true }]/>
```

All three render the same HTML:

```html
<div class="a c"></div>
```

Each key of an object is a class name, included when its value is truthy. Every falsy value drops the class. Objects are read one level deep: a value is only tested for truthiness, never traversed.

Arrays may be nested to any depth and spread, and their falsy entries are skipped. A toggled class may not repeat a name the rest of the value writes: Marko updates it on its own, so `class=["a", { a: on }]` is an error.

```marko
<let/query="">

<input
  value:=query
  class=["field", query && ["field-filled", { "field-error": !query.trim() }]]
>
```

### `style=`

In addition to strings, Marko supports passing arrays and objects to the `style=` attribute.

```marko
// string
<div style="display:block;margin-right:16px"/>

// object
<div style={ display: "block", "margin-right": "16px" }/>

// array
<div style=["display:block", null, { "margin-right": "16px" }]/>
```

All three produce the declaration list `display:block;margin-right:16px`. Declarations are joined with `;`, and no trailing `;` is added.

Object keys are written out verbatim, so they must be hyphen-case CSS property names.

> [!WARNING]
> Unlike [the DOM `style` API](https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement/style), keys are never converted, so a camelCased key renders as invalid CSS the browser ignores.
>
> ```marko
> // ❌ (INCORRECT) renders `backgroundColor:red`
> <div style={ backgroundColor: "red" }/>
>
> // ✅
> <div style={ "background-color": "red" }/>
> ```
>
> The compiler warns on camelCased keys it can see statically, and debug builds warn at runtime for keys from dynamic objects. Both suggest the hyphen-case name.

Values are stringified as-is, with no unit inference: `style={ "margin-right": 16 }` renders `margin-right:16`, not `margin-right:16px`. Numbers are only meaningful for unitless properties such as `line-height` or `z-index`, and the TypeScript types reject any number other than `0` for length properties.

A declaration is dropped when its value is `false`, `null`, `undefined` or an empty string, but `0` is kept, so `style={ width: 0 }` renders `width:0`. This differs from `class=` objects, where every falsy value drops the class.

> [!TIP]
> The TypeScript types reject `false` as an object value, so conditional declarations belong at the array level.
>
> ```marko
> <div style=["display:block", isError && { color: "red" }]/>
> ```

Arrays nest and spread exactly as they do for [`class=`](#class). A property may appear only once in a `style` value, since Marko may update each one on its own, so `style=["color:blue", { color: accent }]` is an error. Custom properties are written out like any other key, though the TypeScript types require [registering](./typescript.md#registering-css-properties-eg-for-custom-properties) each one.

### `content=`

Native tags accept their body content as a `content=` attribute. The value may be a [`<define>`](./core-tag.md#define) tag variable, an imported template, or the [content](./language.md#tag-content) the surrounding template received.

Because `content` arrives as part of `input`, a [spread](./language.md#spread-attributes) is enough to implement a tag that wraps an element around the content it receives.

```marko
/* field-row.marko */
<fieldset ...input/>
```

```marko
/* signup.marko */
<field-row class="row">
  <label for="email">Email</label>
  <input id="email" name="email" type="email">
</field-row>
```

The spread applies `class` to the `<fieldset>` and renders the content inside it:

```html
<fieldset class="row"><label for="email">Email</label><input id="email" name="email" type="email"></fieldset>
```

Passing the attribute explicitly places the content on a specific element, such as an inner wrapper:

```marko
<section class="card">
  <h2>${input.title}</h2>
  <div class="card-body" content=input.content/>
</section>
```

`content=` is reactive. Swapping the value replaces the rendered content in place, leaving the element itself untouched.

```marko
<let/expanded=false>
<define/Summary>
  <h2>${input.title}</h2>
</define>
<define/Details>
  <h2>${input.title}</h2>
  <p>${input.description}</p>
</define>

<article content=(expanded ? Details : Summary)/>

<button onClick() { expanded = !expanded }>toggle</button>
```

> [!WARNING]
> A literal body takes precedence over `content=`, which is then never rendered. Any body counts, including one that produces no output of its own, such as a body holding only a [comment](./language.md#comments).
>
> ```marko
> <div content=Summary>
>   // this comment is body content, so `Summary` never renders
> </div>
> ```

Attributes are merged from left to right, so ordering decides the result when `content=` accompanies a spread. Setting it after a spread overrides the content coming from that spread, and `content=undefined` forwards every other attribute while dropping the content entirely.

```marko
<div ...input content=undefined/>
```

Tags that cannot contain markup reject the attribute at compile time. [Void elements](https://developer.mozilla.org/en-US/docs/Glossary/Void_element) such as `<img>` report:

```text
The `<img>` tag cannot have content, so it does not support the `content` attribute.
```

`<textarea>` and `<title>` take their body as text, and report:

```text
The `<textarea>` tag takes its content from its body as text, so it does not support the `content` attribute.
```

> [!NOTE]
> On [`<meta>`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meta), `content` is a real HTML attribute and keeps that meaning, including when applied through a spread. It is the only native tag whose `content` is written to the element instead of rendered as content.
>
> ```marko
> <let/height=630>
> <meta property="og:image:height" content=height>
> ```

For typing content on a custom tag, see [Typing `content`](./typescript.md#typing-content).

### Event Handlers

Attributes on native tags that begin with `on` followed by `-` or a capital letter are attached as [event handlers](https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener).

When the attribute starts with `on-` the event name casing is preserved, otherwise the event name is all lowercased.

- `onDblClick` → `dblclick`
- `on-DblClick` → `DblClick`

```marko
<button onClick() { alert("Hi!") }>
  Say Hi
</button>

// equivalent to

<button on-click() { alert("Hi!") }>
  Say Hi
</button>
```

> [!NOTE]
> Event handlers are typically written using the [method shorthand](./language.md#shorthand-methods) for readability.

The value for the attribute must be either a function or a [falsy](https://developer.mozilla.org/en-US/docs/Glossary/Falsy) value, allowing for conditional event handlers:

```marko
<let/clicked=false>
<button onClick=!clicked && (() => {
  alert("First click!");
  clicked = true;
})>
  Click me!
</button>
```

> [!TIP]
> Since native events are all lowercase, the `onCamelCase` event naming can help with readability of multi-word events:
>
> ```marko
> <canvas onContentVisibilityAutoStateChange() {  }/>
> ```
>
> Some [custom elements](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_custom_elements) may emit non lowercase event names, in which case (pun intended 😏) you should use `on-` which preserves the casing.

<!---->

> [!CAUTION]
> Even though Marko _does_ support [native HTML inline event handler attributes](https://developer.mozilla.org/en-US/docs/Web/HTML/Attributes#event_handler_attributes), it's recommended to avoid them since they're detached from Marko's reactivity system and may lead to [CSP](https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP) / [XSS](https://developer.mozilla.org/en-US/docs/Glossary/Cross-site_scripting) issues.
>
> ```marko
> <button onclick="this.innerHTML++">0</button>
> ```

#### Handler Arguments

An event handler receives two arguments: the [`Event`](https://developer.mozilla.org/en-US/docs/Web/API/Event) and the element the handler was attached to.

```marko
<form onSubmit(event, form) {
  event.preventDefault();
  fetch("/subscribe", { method: "POST", body: new FormData(form) });
}>
  <input name="email" type="email">
  <button>Subscribe</button>
</form>
```

The second argument matters when an event originates from a descendant. `event.target` is the element the event was dispatched on, which for a click inside a `<button>` may be an inner `<span>`, while the second argument is always the element carrying the `on*` attribute.

> [!WARNING]
> [`event.currentTarget`](https://developer.mozilla.org/en-US/docs/Web/API/Event/currentTarget) is not available in Marko event handlers. Because handlers are [delegated](#delegation), `currentTarget` is the `document` in an optimized build, and in a debug build reading it logs an error to the console and evaluates to `null`. The second argument, or an [element reference](#element-references), replaces it.

#### Delegation

Marko does not call `addEventListener` for each element. The first time a handler for an event type is attached, a single listener for that type is registered on the `document` with [capture](https://developer.mozilla.org/en-US/docs/Web/API/EventTarget/addEventListener#capture) enabled. When the event fires, that listener invokes the handler on the event's target and then, for events that bubble, the handler on each of its ancestors.

This has a few observable effects.

- Marko handlers run before listeners added with `addEventListener` on the element itself or on any ancestor below the `document`.
- `event.stopPropagation()` in a Marko handler prevents handlers on ancestor elements from running, and stops the event before it reaches any `addEventListener` listener below the `document`, including one on the same element. Calling it from a listener attached below the `document` has no effect on Marko handlers, which have already run.
- Events that do not bubble, such as `focus`, `blur`, and `load`, only reach a handler on the element the event was dispatched on. A handler on an ancestor is never called for them.

### Tags with Enhanced `value` Attributes

The HTML `<input>` tag has a `value=` attribute that reflects the state of the `<input>`. Marko adds this attribute to a few other tags that hold internal state.

#### `<input type="radio">` and `<input type="checkbox">`

Radio and checkbox inputs support a `checkedValue=` attribute. When this attribute matches the input's `value=` attribute, it will be `checked`.

`checkedValue=` may be set to a string, in which case only one value will match (for use with `type="radio"`), or an array of strings, in which case multiple values may match (for use with `type="checkbox"`).

Multiple radios sharing one `checkedValue=` are coordinated through it, while `name=` keeps its native role of grouping radios for form submission and keyboard navigation.

#### `<select>`

The `<select>` tag is unique in that its state is internally synchronized with the `<option>` tags in its body. Marko exposes this state via the `value=` attribute.

`value=` may be set to a string, in which case it mirrors the `<select>`'s `.value` property, the value of the selected `<option>`. It may also be set to an array of strings, in which case multiple `<option>`s may be selected (for use with `<select multiple>`).

Marko renders `selected` on each nested `<option>` whose `value=` matches, rather than writing an attribute to the `<select>`. The comparison is between strings: `value=25` matches `<option value="25">`, and `undefined` or `null` matches an `<option>` with an empty `value=`. An array matches element-wise, selecting every `<option>` whose value it contains.

Every `<option>` inside a `<select>` that has `value=` or `valueChange=` must carry its own `value=`, including options nested in [`<optgroup>`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/optgroup) or a control flow tag such as [`<for>`](./core-tag.md#for). An `<option>` without one is a compile error.

> [!WARNING]
> `selected=` on an `<option>` inside such a `<select>` is also a compile error. The initial selection comes from the select's `value=`.

#### `<textarea>`

In HTML, `<textarea>` holds its value inside its body. In Marko, this state can also be held in the `value=` attribute, which is useful for the textarea change handler.

### Change Handlers

Some native tags in Marko have additional attributes that make them **controllable**. These attributes end with `Change` and are designed to work with the [bind shorthand](./language.md#shorthand-change-handlers-two-way-binding).

For DOM elements that maintain internal state separate from an associated attribute, Marko uses "uncontrolled" attributes by default, meaning it only sets the attribute value and not the internal value.

```marko
<input value="hello">
```

Above is among the simplest of examples, but interestingly its behavior is different across frameworks in subtle ways.

In some frameworks, like React, this would be a "read-only" `<input>`. Marko takes a different approach, allowing the input's state to be managed natively by the browser.

Adding state introduces some nuances in behavior.

```marko
<let/message="hello">

<input value=message>

<div>${message}</div>

<button onClick() { message = "goodbye" }>Click Me</>
```

In this example, typing in the `<input>` and then clicking the `<button>` might not behave as expected. The `<div>` text updates only when the button is clicked, and the `<input>` doesn't reflect the new "goodbye" value.

This occurs because there are two separate states, which update independently:

1. The Marko-managed state in `<let/message>`
2. The internal state of the `<input>` value

To synchronize these two states and their updates, Marko includes a special `valueChange` attribute on `<input>`.

```marko
<let/message = "hello">

<input value=message valueChange() {}>

<div>${message}</div>

<button onClick() { message = "goodbye" }>Click Me</>
```

The `valueChange` attribute transforms the behavior:

- Typing in the `<input>` updates both the `<input>` and the `<div>`
- Clicking the `<button>` updates both the `<input>` and the `<div>`

There is now only one state! This synchronization occurs because `valueChange`:

1. Captures internal `<input>` changes
2. Updates the `message` variable, which then updates the `value=` attribute

The `valueChange` function is called whenever the `<input>` would normally update, allowing a parent component to synchronize its state with the input's internal state.

```marko
<let/message = "hello">

<input value=message valueChange(newMessage) { message = newMessage }>

<div>${message}</div>

<button onClick() { message = "goodbye" }>Click Me</>
```

In this example, there is a single state _and_ updates from both sources are handled. Typing in the `<input>` and clicking the `<button>` cause changes to both the `<div>` and the `<input>` itself. Everything is in sync!

Marko has [a shorthand](./language.md#shorthand-change-handlers-two-way-binding) for simple reflective change handlers like this, allowing the example to be simplified to:

```marko
<let/message="Hello">

<input value:=message>

<div>${message}</div>

<button onClick() { message = "Goodbye" }>Click Me</>
```

With this shorthand all that is needed to go from "uncontrolled" to "controlled" for the `value` attribute was to swap from `value=` to `value:=`.

For cases besides the most simple, manual `valueChange` handlers are required.

```marko
<let/message = "hello">

<input value=message valueChange(newMessage) { message = newMessage.toLowerCase() }>

<div>${message}</div>

<button onClick() { message = "goodbye" }>Click Me</>
```

All changes to this `<input>` are intercepted _and manipulated_. In this example, all UPPERCASE characters are automatically converted to lowercase. This pattern is useful for [input masking](https://css-tricks.com/input-masking/) and more - and it's built in!

```marko
// uncontrolled - The browser owns the state
<input value="hello">

// controlled - The `inputValue` tag variable owns the state
<let/inputValue="hello">
<input value:=inputValue>

// controlled - Modifications to `<input>` are transformed
<let/creditCardNumber="5555 5555 555">
<input
  value=creditCardNumber
  valueChange(v) {
    creditCardNumber = [...v.replace(/\D/g, "").matchAll(/\d{1,4}/g)].join(" ");
  }
>
```

#### `<input>` (`valueChange=`, `checkedChange=`, `checkedValueChange=`)

The `<input>` tag has 3 change handlers, which are each related to an input type.

The `value=` attribute may be controlled with `valueChange=`

```marko
<let/text="">
<input type="text" value:=text>
<input type="text" value=text valueChange(value) { text = value.toLowerCase() }>
```

> [!CAUTION]
> The value of `<input>` is _always_ a string, so numbers need to be casted.
>
> ```marko
> <let/number=0>
>
> // ❌ (INCORRECT) this will set number to a string when updated
> <input type="number" value:=number>
>
> // ✅ cast the string value to a number during the change handler
> <input type="number" value=number valueChange(value) { number = +value }>
> ```

The `checked=` attribute may be controlled with `checkedChange=`

```marko
<let/checked=false>
<input type="checkbox" checked:=checked>
<input type="checkbox" checked=checked checkedChange(value) { checked = value }>
```

The [added `checkedValue=` attribute](#input-typeradio-and-input-typecheckbox) also has a change handler. Each radio in a group carries its own `value=` and binds the same `checkedValue=`.

```marko
<let/speed="ground">

<form>
  <label>
    <input type="radio" name="speed" value="ground" checkedValue:=speed>
    Ground
  </label>
  <label>
    <input type="radio" name="speed" value="overnight" checkedValue:=speed>
    Overnight
  </label>
</form>
```

Selecting a member calls the change handler with the new value, and the rendered selection follows the `checkedValue=` that results. A handler that ignores the new value keeps the current selection.

#### `<select>` (`valueChange=`)

The `<select>` tag has a change handler for [Marko's added `value=` attribute](#select).

```marko
<let/language="en">
<select value:=language>
  <option value="en">English</option>
  <option value="pt-br">Portuguese (Brazil)</option>
  <option value="it">Italian</option>
</select>
```

The handler receives the selected option's value as a string. When `value=` is an array the handler receives an array of the selected values, which is how [`<select multiple>`](#select) is controlled.

```marko
<let/topics=["runtime"]>

<select multiple value:=topics>
  <option value="runtime">Runtime</option>
  <option value="compiler">Compiler</option>
  <option value="tooling">Tooling</option>
</select>
```

#### `<textarea>` (`valueChange=`)

The `<textarea>` tag has a change handler for [Marko's added `value=` attribute](#textarea).

```marko
<let/text="">
<textarea value:=text/>
```

#### `<details>` (`openChange=`)

The `<details>` tag has a change handler for its `open=` attribute.

```marko
<let/open=false>
<details open:=open/>

<button onClick() { open = false }>
  Collapse
</button>
```

Without `openChange=`, `open=` applies only on the render that creates the element, and the browser owns the state from then on. `open:=` keeps the value and the element in sync.

#### `<dialog>` (`openChange=`)

The `<dialog>` tag has a change handler for its `open=` attribute.

```marko
<let/open=false>
<dialog open:=open>Hello!</dialog>

<button onClick() { open = !open }>
  Toggle
</button>
```

Without `openChange=`, `open=` applies only on the render that creates the element, as on [`<details>`](#details-openchange).

> [!Warning]
> The `open` attribute of the `<dialog>` tag can be used to control a non-modal dialog. However if you need a modal dialog, you should use [the `.showModal()` method](https://developer.mozilla.org/en-US/docs/Web/API/HTMLDialogElement/showModal) directly. Calling this method will _not_ cause `openChange` to fire as the HTML `<dialog>` only fires an event on `close`.

#### Form Reset

Resetting a form, through a `<button type="reset">` or [`form.reset()`](https://developer.mozilla.org/en-US/docs/Web/API/HTMLFormElement/reset), returns each controlled form element to the value it was first rendered with. Later updates to the bound state change the element without changing that default. Marko calls the change handler of every element the reset changed, passing the restored value, so the bound state follows the element back.

```marko
<let/tracking="1Z999AA10">

<form>
  <input value:=tracking>
  <button type="reset">Reset</button>
</form>

<div>${tracking}</div>
```

Editing the field and resetting the form restores `1Z999AA10` to both the `<input>` and `tracking`.

> [!NOTE]
> The change handlers run in an animation frame after the reset, so the element updates immediately while the bound state follows on the next frame. Calling `preventDefault()` on the `reset` event cancels the reset along with those handler calls.

## Attribute Spreads

A [spread](./language.md#spread-attributes) supplies a native tag's attributes as an object, and that object owns the element's attribute set. An attribute the object stops providing is removed on the next update.

```marko
<let/link={ href: "/report.csv", download: "report.csv" }>

<a ...link>Quarterly report</a>

<button onClick() { link = { href: "/report.csv" } }>Open in browser</button>
```

Clicking the button leaves `<a href="/report.csv">`, with `download` removed.

> [!WARNING]
> Removal covers every attribute present on the element, including any written by code outside Marko. An attribute that must survive an update belongs in the spread object or after the spread.

Attributes written after a spread are excluded from what the spread owns. The compiler records their names, so the spread neither overrides nor removes them, which is how a tag keeps part of an element fixed while forwarding the rest of its `input`.

```marko
<a ...input class=["external", input.class] target="_blank" rel="noreferrer"/>
```

`target` and `rel` hold regardless of what `input` carries, and `class=` composes the caller's value with the tag's own. An attribute written before a spread is merged into the object instead, so the spread's value for that name wins.

[`class=`](#class) and [`style=`](#style) keep their object and array handling when supplied by a spread, and a [change handler](#change-handlers) still pairs with its attribute when both arrive in the object.

```marko
<let/note="">
<const/composer={ rows: 4, value: note, valueChange(next) { note = next } }>

<textarea ...composer/>
```

An [event handler](#event-handlers) written after a spread claims its event, so an entry in the object naming that same event is not attached. The object still carries it, which is how a tag wraps a handler it was passed.

## Enhanced Tags

Some native tags have special meaning in Marko, and don't behave exactly like their HTML counterpart.

### `<script>`

Marko's [`<script>` tag](./core-tag.md#script) is used for browser effects.

A native HTML `<script>` may be included with `<html-script>`.

```marko
<html-script type="application/json">
  { "foo": [ "bar", "baz" ] }
</html-script>
```

### `<style>`

Marko's [`<style>` tag](./core-tag.md#style) generates `.css` files.

Though almost never recommended, a native HTML `<style>` may be included with `<html-style>`.

### `<!-- comment -->`

By default, Marko strips [comments](./language.md#comments) from the output.

A native HTML `<!-- comment -->` may be included with [`<html-comment>`](./core-tag.md#html-comment)


----------

<!-- lazy-loading.md -->

# Lazy Loading

By default the JavaScript for every [custom tag](./custom-tag.md) used on a page is included in that page's bundle. The `load` [import attribute](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/import/with) instead splits the tag into its own bundle, which is fetched in the browser only after a [trigger](#triggers) has fired.

```marko
import VideoPlayer from "<video-player>" with { load: "visible#hero" }

<section#hero>
  <VideoPlayer src=input.src/>
</section>
```

When rendered on the server, a lazily loaded tag writes its HTML immediately like any other tag. Only its client-side JavaScript is deferred, and the tag becomes interactive once the trigger has fired and its bundle has loaded.

When rendered in the browser, nothing is displayed in the tag's place until the trigger has fired and its bundle has loaded. The [`<try>` tag](./core-tag.md#try) can be used to show [placeholder content](#placeholders--errors) in the meantime.

Attributes passed to a lazily loaded tag remain reactive while it loads. Once its JavaScript arrives, the tag picks up the latest values.

> [!NOTE]
> The `load` attribute may only be used when importing a [custom tag](./custom-tag.md) as a [default import](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/import#default_import). It works with both relative paths and the [tag `import` shorthand](./language.md#tag-import-shorthand).

## Triggers

The value of the `load` attribute is either [`"render"`](#render) or one or more triggers which determine when the tag's JavaScript is loaded.

> [!NOTE]
> The `load` value is read at build time, so it must be a static string and cannot reference reactive variables or other runtime values. A trigger controls only when a tag's JavaScript is fetched, independent of the rendering logic that decides whether the tag is shown.

Most triggers accept a [CSS selector](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_selectors) for an element to watch, and some accept additional options using a query string syntax.

The selector is matched with [`document.querySelector`](https://developer.mozilla.org/en-US/docs/Web/API/Document/querySelector), so any selector works, not only IDs: `visible#hero`, `visible.hero`, and `visible[data-hero]` each watch their matching element. Because the selector follows immediately after the trigger name, a bare type selector like `section` must be separated from it with a space, as in `visible section`.

> [!NOTE]
> If a trigger's selector does not match any element on the page, the tag's JavaScript is loaded immediately.

### `render`

Loads the tag's JavaScript as soon as the tag is rendered.

```marko
import MarkdownEditor from "<markdown-editor>" with { load: "render" }

<MarkdownEditor value=input.draft/>
```

The `render` trigger does not wait for any user interaction. It splits the tag into its own bundle that is only loaded on pages which actually render the tag, which is useful for tags that are rendered conditionally or are heavy enough to be worth splitting out of the main bundle.

The `render` trigger must be used alone and cannot be combined with [multiple triggers](#multiple-triggers).

### `visible`

Loads the tag's JavaScript once the element matching the selector becomes visible in the viewport (via an [`IntersectionObserver`](https://developer.mozilla.org/en-US/docs/Web/API/IntersectionObserver)).

```marko
import Comments from "<comments>" with { load: "visible.comments" }

<section.comments>
  <Comments post=input.post/>
</section>
```

The observer's [`rootMargin`](https://developer.mozilla.org/en-US/docs/Web/API/IntersectionObserver/rootMargin) may be configured to begin loading before the element actually enters the viewport.

```marko
import Comments from "<comments>" with { load: "visible.comments?rootMargin=100px" }
```

### `idle`

Loads the tag's JavaScript when the browser is idle (via [`requestIdleCallback`](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestIdleCallback)). In browsers without `requestIdleCallback`, loading begins immediately.

```marko
import Recommendations from "<recommendations>" with { load: "idle" }

<Recommendations/>
```

A `timeout` (in milliseconds) may be provided to ensure loading begins even if the browser never becomes idle.

```marko
import Recommendations from "<recommendations>" with { load: "idle?timeout=2000" }
```

The `idle` trigger does not accept a selector.

### `media`

Loads the tag's JavaScript once the [media query](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_media_queries/Using_media_queries) in parentheses matches. Loading begins immediately if the query already matches, otherwise as soon as it first does.

```marko
import MobileNav from "<mobile-nav>" with { load: "media(max-width: 768px)" }

<MobileNav/>
```

This pairs well with tags hidden by CSS breakpoints, so that (for example) desktop users never download mobile-only UI.

> [!TIP]
> To apply a media trigger everywhere a tag is used rather than repeating it at each import, wrap the tag in a [facade](#facade-tags).

### Events

A trigger beginning with `on` loads the tag's JavaScript the first time the matching event fires on the element matching the selector.

```marko
import EmojiPicker from "<emoji-picker>" with { load: "on-focus[name=message]" }

<input name="message" placeholder="Say something nice">
<EmojiPicker/>
```

The event name follows the same casing rules as [event handler attributes](./native-tag.md#event-handlers): with `on-` the event name casing is preserved, otherwise the event name is all lowercased (so `on-click` and `onClick` are equivalent).

### Multiple Triggers

Multiple triggers may be combined with `|`. The tag's JavaScript is loaded when the first of them fires.

```marko
import ChatWidget from "<chat-widget>" with { load: "on-mouseover#chat | idle?timeout=5000" }

<button#chat>Chat with us</button>
<ChatWidget/>
```

## Facade Tags

A `load` import applies only at the import site, so every consumer of a tag must opt in to lazy loading individually. A tag can instead be made _always_ lazy by wrapping it in a facade: a small tag that lazily imports the real implementation and forwards its input.

> [!WARNING]
> All import sites of a lazily loaded tag share one bundle, so a tag imported with `load` in more than one template should declare the same trigger at each import site. A facade keeps that trigger in one place.

Placing that implementation in a nested [`tags/` directory](./custom-tag.md#relative-custom-tags) keeps it private to the facade, so the rest of the application can only reach the lazy version.

```text
tags/
    location-map/
        index.marko
        tags/
            map-impl.marko
```

The facade is discovered as `<location-map>`, while `<map-impl>` lives in its own nested `tags/` directory and is only resolvable from within the facade.

```marko
/* tags/location-map/index.marko */
import MapImpl from "<map-impl>" with { load: "render" }

<MapImpl ...input/>
```

`<location-map>` can now be used anywhere in the application and its JavaScript is always split into a separate bundle, with no `load` attribute required at the call site. Any [trigger](#triggers) may be used in the facade, so a heavy below-the-fold widget might default to `visible` rather than `render`.

## Placeholders & Errors

In the browser, a lazily loaded tag behaves like [async content](./core-tag.md#await): while its JavaScript is loading, a [`<try>`](./core-tag.md#try) ancestor displays its [`@placeholder`](./core-tag.md#placeholder) content, and if loading fails the error is handled by the nearest [`@catch`](./core-tag.md#catch).

```marko
import PriceChart from "<price-chart>" with { load: "visible.chart" }

<figure.chart>
  <try>
    <PriceChart symbol=input.symbol/>

    <@placeholder>
      Loading chart...
    </@placeholder>

    <@catch|err|>
      Failed to load chart: ${err.message}
    </@catch>
  </try>
</figure>
```

## Bundler Support

Lazy loading is coordinated with the bundler through the `linkAssets` compiler option. [`@marko/vite`](https://github.com/marko-js/vite) (and therefore [Marko Run](../marko-run/getting-started.md)) configures this automatically, so no setup is required.

> [!NOTE]
> Integrations that do not configure `linkAssets`, such as `@marko/vite` with `linked: false` (used by Storybook), cannot code-split. A `with { load }` import then compiles as a normal eager import, so templates that render a lazily-loaded component still build and render normally.


----------

<!-- typescript.md -->

# TypeScript

Marko’s TypeScript support offers in-editor error checking, makes refactoring less scary, verifies that data matches expectations, and even helps with API design.

## Enabling TypeScript in your Marko project

TypeScript 7.1 and later reads `.marko` files through a [content mapper](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1/), which `@marko/language-tools` provides:

```sh
npm install -D typescript@latest @marko/language-tools@latest
```

There are two (non-exclusive) ways to add TypeScript to a Marko project:

- **For sites and web apps**, [a `tsconfig.json` file](https://www.typescriptlang.org/docs/handbook/tsconfig-json.html) at the project root that names the content mapper is the only requirement:

  ```json
  {
    "include": ["src/**/*"],
    "contentMappers": [
      { "package": "@marko/language-tools", "extensions": [".marko"] }
    ],
    "compilerOptions": {
      "noEmit": true
    }
  }
  ```

- **For [packages of Marko tags](./custom-tag.md#installed-custom-tags)**, publish the output of [`@marko/type-check`](#building-packages). Next to each `.marko` file it emits a `.d.marko.ts` file holding the tag's types, which exposes type-checking and autocomplete for the published tags.

The content mapper replaces `@marko/ts-plugin`, which is no longer necessary in `compilerOptions.plugins`. The [upgrade notes](https://github.com/marko-js/language-server/tree/main/packages/type-check#upgrading-from-version-3) list the other changes since version 3 of the language tools. TypeScript 7 can also be [installed beside an older version](https://github.com/marko-js/language-server/tree/main/packages/type-check#installation) that other tools depend on.

> [!TIP]
> A codebase that mixes JavaScript and TypeScript, such as one migrating incrementally, can override these defaults by setting `"script-lang"` to `"ts"` or `"js"` in a `marko.json`.
>
> Marko will crawl up the directory looking for a `marko.json` with `script-lang` defined, allowing folders to opt in to or out of TypeScript.

### CSS Modules

Listing `.module.css` in the content mapper's `extensions` types the imports of those files as objects of the class names and ids written in them. The same applies to `.module.scss` and `.module.less`.

```json
"contentMappers": [
  {
    "package": "@marko/language-tools",
    "extensions": [".marko", ".module.css"]
  }
]
```

## Typing `input`

A `.marko` file will use any exported `Input` type for [that file’s `input` object](./language.md#input).

This can be `export type Input` or `export interface Input`.

### Example

```marko
/* PriceField.marko */
export interface Input {
  currency: string;
  amount: number;
}

<label>
  Price in ${input.currency}:
  <input type="number" value=input.amount min=0 step=0.01>
</label>
```

Since it is exported, `Input` may be accessed from other `.marko` and `.ts` files:

```marko
import { Input as PriceInput } from "<PriceField>";
import { ExtraTypes } from "lib/utils.ts";
export type Input = PriceInput & ExtraTypes;
```

```marko
import { Input as PriceInput } from "<PriceField>";
export interface Input extends PriceInput {
  discounted: boolean;
  expiresAt: Date;
};
```

### Generic `Input`

[Generic Types and Type Parameters](https://www.typescriptlang.org/docs/handbook/2/generics.html) on `Input` are recognized throughout the entire `.marko` template (excluding [static statements](./language.md#static)).

```marko
export interface Input<T> {
  options: T[];
  onSelect: (newVal: T) => unknown;
}

static function staticFn() {
  // can NOT use `T` here
}

<const/instanceFn(val: T) {
  // can use `T` here
}/>

// can use `as T` here
<select onInput(evt) { input.onSelect(options[evt.target.value] as T) }>
  <for|value, i| of=input.options>
    <option value=i>${value}</option>
  </for>
</select>
```

### Tag Documentation

A doc comment above the exported `Input` documents the template itself. Editors show it when hovering the tag's name wherever the template is used, along with JSDoc tags such as `@deprecated` and `@see`.

```marko
/**
 * Shows a rating out of five as filled stars.
 * @see https://example.com/design/rating
 */
export interface Input {
  /** The rating, from 0 to 5. */
  value: number;
}

<span role="img" aria-label=`${input.value} out of 5`>
  ${"★".repeat(input.value)}${"☆".repeat(5 - input.value)}
</span>
```

In a JavaScript template, the comment holding the `Input` [`@typedef`](#jsdoc-support) documents the template the same way.

## Built-in Marko Types

Marko exposes common [type definitions](https://github.com/marko-js/marko/blob/main/packages/runtime-tags/index.d.ts) through the `Marko` [TypeScript namespace](https://www.typescriptlang.org/docs/handbook/namespaces.html):

- **`Marko.Template<Input, Return>`**
  - The type of a `.marko` file
  - `typeof import("./template.marko")`
- **`Marko.TemplateInput<Input>`**
  - The object accepted by the render methods of a template. It includes the template's `Input` and `$global` values.
- **`Marko.Body<Params, Return>`**
  - Used to type [tag content](./language.md#tag-content)
- **`Marko.Renderable`**
  - All values accepted by the [`<${dynamic}/>` tag](./language.md#dynamic-tags)
  - `string | Marko.Template | Marko.Body | { content: Marko.Body | Marko.Template | string }`
- **`Marko.Global`**
  - The type of [the `$global` object](./language.md#global)
  - Extended with [application specific properties](#typing-global)
- **`Marko.RenderedTemplate`**
  - The result of [rendering a Marko template](./template.md#templaterenderinput)
  - `ReturnType<Marko.Template["render"]>`
- **`Marko.MountedTemplate<Input, Return>`**
  - The result of [mounting a Marko template](./template.md#templatemountinput-node-position)
  - `ReturnType<Marko.Template["mount"]>`
- **`Marko.NativeTags`**
  - An object containing all [native tags](./native-tag.md) and their types
  - Each entry is a `Marko.NativeTag`, so `div` attributes are `Marko.NativeTags["div"]["input"]`
- **`Marko.NativeTag<Input, Return>`**
  - The type of a single entry in `Marko.NativeTags`
  - `Input` types the tag's attributes, `Return` the element from its [tag variable](./native-tag.md#element-references)
- **`Marko.HTMLAttributes<T>`** and **`Marko.SVGAttributes<T>`**
  - The global attributes and events shared by all HTML tags and all SVG tags, respectively
  - `T` types the element passed to `on*` handlers, defaulting to `Element`
- **`Marko.Input<TagName>`** and **`Marko.Return<TagName>`**
  - Helpers to extract the input and return types from native tags (when a string is passed) or custom tags.
- **`Marko.BodyParameters<Body>`** and **`Marko.BodyReturnType<Body>`**
  - Helper to extract the parameters and return types from a `Marko.Body`
- **`Marko.AttrTag<T>`**
  - Used to represent types for [attributes tags](./language.md#attribute-tags)
  - A single attribute tag, with a `[Symbol.iterator]` to consume any repeated tags

### Class API Types

Types for the [Class API](https://v5.markojs.com/docs/typescript/#built-in-marko-types), such as `Marko.Component`, `Marko.Out`, and `Marko.Emitter`, are no longer included in Marko 6. They remain available through the `marko@5` package when [using multiple Marko versions](../guide/marko-5-interop.md).

### Typing `content`

A commonly used type from the `Marko` namespace is `Marko.Body` which can be used to type the [content](./language.md#tag-content) in `input.content`:

```marko
/* child.marko */
export interface Input {
  content?: Marko.Body;
}
```

Here, all of the following are acceptable:

```marko
/* index.marko */
<child/>
<child>Text in render body</child>
<child>
  <div>Any combination of components</div>
</child>
```

Passing other values (including components) causes a type error:

```marko
/* index.marko */
import OtherTag from "<other-tag>";
<child content=OtherTag/>
```

#### Typing Tag Parameters

Tag parameters are provided to the `content` by the child tag. For this reason, `Marko.Body` allows typing of its parameters:

```marko
/* for-by-two.marko */
export interface Input {
  to: number;
  content: Marko.Body<[number]>
}

<for|i| from=0 to=input.to step=2>
  <${input.content}(i)/>
</for>
```

```marko
/* index.marko */
<for-by-two|i| to=10>
  <div>${i}</div>
</for-by-two>
```

### Typing Attribute Tags

All attribute tags are typed as iterable with a `[Symbol.iterator]`, regardless of intent. This means all attribute tag inputs must be wrapped in `Marko.AttrTag`.

```marko
/* my-select.marko */
export interface Input {
  option: Marko.AttrTag<Marko.HTML.Option>
}

<select>
  <for|option| of=input.option>
    <option ...option/>
  </for>
</select>
```

### Extending native tag types within a Marko tag

The types for native tags are accessed via the global `Marko.HTML` namespace. Here's an example of a component that extends the `button` html tag:

```marko
/* color-button.marko */
export interface Input extends Marko.HTML.Button {
  color: string;
}

<const/{ color, ...attrs }=input>

<button style=`color: ${color}` ...attrs/>
```

> [!TIP]
> Since Marko 6, native tags have supported including [`content`](./native-tag.md#content) as an attribute so there is no need to inject manually
>
> ```marko
> <button style=`color: ${color}` ...attrs>
>   // no longer required!
>   <${input.content}/>
> </button>
> ```

SVG tag types live in the parallel `Marko.SVG` namespace.

```marko
export interface Input extends Marko.SVG.Path {
  dashed: boolean;
}

<const/{ dashed, ...attrs }=input>

<path fill="none" stroke-dasharray=dashed && "6 3" ...attrs/>
```

### Registering a new native tag (e.g. for custom elements)

A custom element is declared as an HTML tag in the project's `marko.json`, which [tag discovery](./custom-tag.md) reads:

```json
/* marko.json */
{
  "<range-slider>": { "html": true }
}
```

Its types are added to the `Marko.NativeTags` interface:

```ts
/* range-slider.ts */
export class RangeSliderElement extends HTMLElement {
  value = 0;
}

interface RangeSliderAttributes extends Marko.HTMLAttributes<RangeSliderElement> {
  value?: number;
  step?: number;
}

declare global {
  namespace Marko {
    interface NativeTags {
      "range-slider": Marko.NativeTag<RangeSliderAttributes, RangeSliderElement>;
    }
  }
}
```

Extending `Marko.HTMLAttributes` carries over the global HTML attributes and events, and its type parameter types the element passed to those event handlers.

```marko
/* index.marko */
<let/threshold=20/>
<range-slider/sliderEl value=threshold step=5 onChange(evt, target) { threshold = target.value }/>
<button onClick() { sliderEl().focus() }>Adjust</button>
```

### Registering new "global" HTML Attributes

```ts
declare global {
  namespace Marko {
    interface HTMLAttributes {
      "my-non-standard-attribute"?: string; // Adds this attribute as available on all HTML tags.
    }
  }
}
```

SVG tags take their global attributes from `Marko.SVGAttributes`, augmented the same way.

### Registering CSS Properties (eg for custom properties)

The [`style=` object](./native-tag.md#style) is typed with `Marko.CSS.Properties`, which extends [csstype](https://github.com/frenic/csstype)'s `PropertiesHyphen`, so keys are hyphen-case CSS property names.

```ts
declare global {
  namespace Marko {
    namespace CSS {
      interface Properties {
        "--foo"?: string; // adds a support for a custom `--foo` css property.
      }
    }
  }
}
```

### Typing `$global`

`Marko.Global` includes an index signature, so any property may be placed on [`$global`](./language.md#global), but undeclared properties read back as `unknown`. Declaring them types `$global` in every template and [render call](./template.md#inputglobal). In a dedicated declaration file, the leading `export {}` makes `declare global` apply.

```ts
export {};

declare global {
  namespace Marko {
    interface Global {
      locale?: string;
      requestId?: string;
    }
  }
}
```

> [!WARNING]
> A property declared without `?` is required in every `$global` passed to `render` or `mount`, since `Marko.TemplateInput` types `$global` as the whole `Marko.Global`.

## TypeScript Syntax in `.marko`

Any JavaScript expression in Marko can also be written as a TypeScript expression.

```marko
<my-tag foo=1 as any>
  ${(input.el as HTMLInputElement).value}
</my-tag>
```

### Tag Type Parameters

```marko
<child <T>|value: T|>
  ...
</child>
```

### Tag Type Arguments

```marko
/* components/child.marko */
export interface Input<T> {
  value: T;
}
```

```marko
/* index.marko */
// number would be inferred in this case, but we can be explicit
<child<number> value=1 />
```

### Method Shorthand Type Parameters

```marko
<child process<T>() { /* ... */ } />
```

### Attribute Type Assertions

The types of attribute values can _usually_ be inferred. When needed, you can assert values to be more specific with [TypeScript’s `as` keyword](https://www.typescriptlang.org/docs/handbook/2/everyday-types.html#type-assertions):

```marko
<some-component
  number=1 as const
  names=[] as string[]
/>
```

### Tag Variable Types

A [tag variable](./language.md#tag-variables) has the type of the value it is given. When a [`<let>`](./core-tag.md#let) starts with a narrower value than it later holds, `as` widens the initial value:

```marko
<let/selected=null as string | null>

<button onClick() { selected = "first" }>Select</button>
```

### Suppressing Errors

A `// @ts-expect-error` or `// @ts-ignore` comment above a tag applies to its opening tag:

```marko
// @ts-expect-error `size` is missing from the published types
<library-card size="large"/>
```

## JSDoc Support

For existing projects that want to incrementally add type safety, adding full TypeScript support is a big leap. This is why Marko also includes full support for [incremental typing via JSDoc](https://www.typescriptlang.org/docs/handbook/intro-to-js-ts.html).

### Setup

You can enable type checking in an existing `.marko` file by adding a `// @ts-check` comment at the top:

```js
// @ts-check
```

If you want to enable type checking for all Marko & JavaScript files in a JavaScript project, you can switch to using a [`jsconfig.json`](https://www.typescriptlang.org/docs/handbook/tsconfig-json.html#using-tsconfigjson-or-jsconfigjson). You can skip checking some files by adding a `// @ts-nocheck` comment to files.

Once that has been enabled, you can start by typing the input with JSDoc. Here's an example component with typed `input`:

```marko
// @ts-check

/**
 * @typedef {{
 *   firstName: string,
 *   lastName: string,
 * }} Input
 */

<div>${firstName} ${lastName}</div>
```

## CI Type Checking

TypeScript also checks `.marko` files outside of the editor. A content mapper is code from the project's dependencies, so running it requires the `--runExternalCode` flag:

```sh
tsc --runExternalCode
```

### Building Packages

The [`@marko/type-check` cli](https://github.com/marko-js/language-server/tree/main/packages/type-check) builds packages of Marko tags. Its `mtc` command runs `tsc --build --runExternalCode`, then writes each template, with its types removed, next to the emitted JavaScript.

```sh
npm install -D @marko/type-check@latest
npx mtc
```

The `tsconfig.json` of a package emits declarations into a separate directory:

```json
{
  "include": ["src/**/*"],
  "contentMappers": [
    { "package": "@marko/language-tools", "extensions": [".marko"] }
  ],
  "compilerOptions": {
    "declaration": true,
    "module": "ESNext",
    "moduleResolution": "bundler",
    "outDir": "dist",
    "rootDir": "src"
  }
}
```

Packages containing JavaScript files also set [`allowJs`](https://www.typescriptlang.org/tsconfig/#allowJs), which includes them in the output.

## Profiling Performance

The [`--generateTrace`](https://www.typescriptlang.org/tsconfig/#generateTrace) flag can be used to determine the parts of a codebase which are using the most resources during type checking.

```sh
tsc --runExternalCode --generateTrace TRACE_DIR
```


----------

<!-- concise-syntax.md -->

# Concise syntax

Marko's concise syntax is very similar to the HTML syntax, except it's more... concise. Angle brackets are removed, and nesting is indentation-based.

All Marko files are in concise mode by default, and switch to HTML mode once there is a tag that uses the HTML syntax.

```marko no-format
div class="thumbnail"
    img src="https://example.com/thumb.png"

// identical to

<div class="thumbnail"><img src="https://example.com/thumb.png" /></div>
```

## Attributes on multiple lines

Attributes may be comma-separated in all Marko tags.

```marko no-format
div id="hello", class=["class1", "class2", "class3"], style={ border: "1px solid red" }
```

Since commas indicate that another attribute is expected, they may be used to spread attributes across multiple lines.

```marko no-format
div id="hello" class="world",
  style={ border: "1px solid red" }
```

By convention, readability is improved if commas are organized at the _beginning_ of each line with attributes.

```marko no-format
div
  ,id="hello"
  ,class=["class1", "class2", "class3"]
  ,style={ border: "1px solid red" }
  -- hello
```

## Text

Two or more hyphens (`--`) followed by whitespace may be used to begin [content](./language.md#tag-content).

If text immediately follows the hyphens, the content is terminated at the end of the line.

```marko no-format
-- Hello world
div -- Hello world
```

If hyphens are followed by a newline, the content is terminated by the same number of hyphens or at the next dedent.

```marko no-format
--
This is
a bunch of
text at the
root of
the tag
--
details
  --
  since this is normal tag content,
  regular <strong>HTML Mode</strong>
  tags may be used freely.
  --
  summary --
    This content is
    implicitly closed
```

> [!TIP]
> There may be _more_ than two hyphens if necessary, but the number hyphens in the open and close must match.
>
> ```marko no-format
> pre
>   ---------------------
>      ---   ---   ---
>    --- -- -- ---  ---
>   ---   ---   ---  ---
>    ---       ---  ---
>     ---     ---  ---
>   ---------------------
> ```

### Root level text

The Marko parser starts out in the concise mode. Therefore, given the following template:

```marko no-format
Hello World
Welcome to Marko
```

The output is:

```marko no-format
<Hello World></Hello><Welcome to Marko></Welcome>
```

The proper way to include root level text is with [code fences](#text).

```marko no-format
-- Welcome to Marko
```

<!--

The proper way to include root level text is with [string literals or code fences](#text).

```marko no-format
"Hello World"
-- Welcome to Marko
```

## Line Termination

A semicolon (`;`) indicates a newline

```marko no-format
div; span; p

// identical to

div
span
p
```

A right angle bracket (`>`) indicates a newline _with_ a tab (i. e. nested content).

```marko no-format
div > span > p

// identical to

div
  span
    p
```

> [!TIP]
> You can use the nesting syntax (`>`) to limit the amount of space before deeply nested content
>
> ```
> div.shell > div.wrapper > p
>   -- This text belongs to the paragraph
> ```

-->

----------

<!-- template.md -->

# Template API Reference

All `.marko` files expose the same API on their [default export](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/export#using_the_default_export).
These methods are used to generate an HTML string on the server, and to modify the [DOM](https://developer.mozilla.org/en-US/docs/Web/API/Document_Object_Model) in the browser.

[Targeted compilation](../explanation/targeted-compilation.md) puts [`render`](#templaterenderinput) in server output and [`mount`](#templatemountinput-node-position) in browser output, so each build carries the method for its environment.

## `Template.render(input)`

| Parameter | Default | Details                                                                                                                 |
| :-------- | :------ | :---------------------------------------------------------------------------------------------------------------------- |
| `input`   | `{}`    | The [`input` object](./language.md#input) for the template. May also include [`$global`](#inputglobal) for global state |

For use on the **server**, the `.render()` API on a Marko template provides an object containing a variety of ways to generate an HTML string. Its first parameter becomes the [`input`](./language.md#input) available within the template.

> [!WARNING]
> A render result holds a single render and the first consumer takes it. Every consumer after that fails with `Cannot read from a consumed render result`, thrown, rejected, or raised as a stream error depending on the consumer. Awaiting more than once is the exception, since the first `await` caches the promise and later ones resolve with the same string.

### Async Iterator

The render result contains an [async iterator](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Iteration_protocols#the_async_iterator_and_async_iterable_protocols), which allows consumption through a [`for await` statement](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/for-await...of).

```js
import Template from "./template.marko";

for await (const chunk of Template.render({})) {
  // send the html chunk somewhere.
}
```

Each iteration yields the HTML flushed since the previous one; a render with no asynchronous content yields a single chunk.

Abandoning the loop with `break`, `return`, or a thrown exception aborts a pending render with the error `Iterator returned before consumed.`, and a later pull rejects with it. The iterator's `throw(reason)` method aborts with the given reason instead.

### Pipe

The `.pipe()` method in the render result object sends the HTML into a [NodeJS `stream.Writable`](https://nodejs.org/api/stream.html#class-streamwritable). Any object with `write(chunk)` and `end()` serves as a target, and a `flush()` method, if present, is called after every chunk to keep a buffering transform such as [`zlib.createGzip()`](https://nodejs.org/api/zlib.html#zlibcreategzipoptions) streaming.

```js
import Template from "./template.marko";
import http from "node:http";

http
  .createServer((req, res) => {
    // Stream rendered html into the server response.
    Template.render({}).pipe(res);
  })
  .listen(3000);
```

### ReadableStream

The `.toReadable()` method in the render result object returns a [WHATWG ReadableStream](https://developer.mozilla.org/en-US/docs/Web/API/ReadableStream). This can be used in environments that support web apis, eg in a web worker.

```js
const webHTMLResponse = new Response(Template.render({}).toReadable(), {
  headers: { "content-type": "text/html" },
});
```

Reading is deferred to the stream's first pull, so wrapping it in a `Response` that is never read leaves the result unconsumed. Cancelling the stream aborts the render with the cancellation reason.

### Thenable

The render result is a [thenable](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise#thenables), so the `.then()`, `.catch()` or `.finally()` methods return a `Promise<string>` that resolves with a buffered HTML string. This may be handled implicitly with the [`await`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/await) keyword.

```js
const html = await Template.render({});
```

> [!NOTE]
> Awaiting buffers the entire document into a string, opting out of streaming.

#### toString

The result implements a `toString()` that returns the buffered `html` synchronously if possible.

```js
const html = Template.render({}).toString();
```

> [!CAUTION]
> Any async behavior (i.e. an [`<await>` tag](./core-tag.md#await)) makes this method throw `Cannot consume asynchronous render with 'toString'` instead of returning partial HTML. An already aborted render, for example through an aborted [`$global.signal`](#globalsignal), throws the abort reason.

## `Template.mount(input, node, position?)`

| Parameter  | Default       | Details                                                                                                                                                                                       |
| :--------- | :------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `input`    | `{}`          | The [`input` object](./language.md#input) for the template. May also include [`$global`](#inputglobal) for global state                                                                       |
| `node`     | `undefined`   | A reference to the DOM node where the template will be rendered                                                                                                                               |
| `position` | `"beforeend"` | Location to render the template, relative to `node`. Value follows the [Element.insertAdjacentHTML API](https://developer.mozilla.org/en-US/docs/Web/API/Element/insertAdjacentHTML#position) |

For use in the **browser/client**, The `.mount()` API on a Marko template builds up a [reactive](./reactivity.md) DOM and inserts it at the specified `node` and `position`. The `input` argument becomes the [`input`](./language.md#input) available within the template.

```js
template.mount({}, document.body); // append to the body.
```

Or with a `position` override

```js
template.mount({}, document.body, "afterbegin"); // prepended to the body
```

> [!NOTE]
> Valid values for `position` are based on [`insertAdjacentHTML()`](https://developer.mozilla.org/en-US/docs/Web/API/Element/insertAdjacentHTML#position):
>
> - `"beforebegin"`: Before the element.
> - `"afterbegin"`: Just inside the element, before its first child.
> - `"beforeend"`: Just inside the element, after its last child.
> - `"afterend"`: After the element.
>
> which, if the element is this `<p>`, can be visualized as
>
> ```html
> <!-- "beforebegin" -->
> <p>
>   <!-- "afterbegin" -->
>   existing body content
>   <!-- "beforeend" (default) -->
> </p>
> <!-- "afterend" -->
> ```

### Render Result

The [`.mount()` API](#templatemountinput-node-position) returns an object with helpers used to update and destroy the instance of the template and DOM that was built, and to access its [return value](#instancevalue).

```js
const instance = template.mount({ name: "foo" }, document.body);
```

> [!Warning]
> This API is **not** the recommended way to update/destroy Marko templates. It is primarily intended to be used in exclusively client rendered environments and/or while testing. Instead the [reactive system](./reactivity.md) should be used.

#### instance.update(input)

The `.update()` method allows providing new [`input`](./language.md#input) to the instance of the template with a reactive update.

```js
instance.update({ name: "bar" });
```

This update to the `input` is applied synchronously. The instance's [`$global`](#inputglobal) is fixed at mount, so a `$global` on the update input is stripped and ignored.

#### instance.destroy()

The `.destroy()` method causes every [`$signal`](./language.md#signal) to be aborted and runs cleanup for the instance.

```js
instance.destroy();
```

#### instance.value

The `.value` property reflects the [tag variable](./language.md#tag-variables) exposed by the template's [`<return>` tag](./core-tag.md#return).

```marko
/* color-picker.marko */
<let/color="#ff8000">
<input type="color" value:=color>
<return=color valueChange(newColor) { color = newColor }/>
```

```js
import ColorPicker from "./color-picker.marko";

const instance = ColorPicker.mount({}, document.body);

instance.value; // The currently selected color
```

When the `<return>` has an [assignable value](./core-tag.md#assignable-return-value), assigning to `.value` updates the template through its `valueChange`.

```js
instance.value = "#0080ff";
```

## `input.$global`

When a template is rendered via the [`render`](#templaterenderinput) or [`mount`](#templatemountinput-node-position) APIs, the `input` object may specify a `$global` property which will be stripped off and used as [`$global`](./language.md#global) within all rendered `.marko` templates.

Some properties on the `$global` are picked up by Marko itself and have predefined functionality. Application specific properties sit alongside them, typed by extending [`Marko.Global`](./typescript.md#typing-global).

### `$global.serializedGlobals`

> `string[] | Record<string, boolean> | undefined`

`$global` stays on the server. Naming a property here also writes its value into the page, which makes it readable as [`$global`](./language.md#global) from client code such as an event handler.

```js
Template.render({
  $global: {
    locale: "en-GB",
    apiToken: "secret",
    serializedGlobals: ["locale"],
  },
});
```

Above, `$global.locale` can be read in the browser and `$global.apiToken` cannot. An object selects the same properties and suits a list assembled in more than one place, which is how [Marko Run](../marko-run/runtime.md#context) exposes it as `ctx.serializedGlobals`.

```js
serializedGlobals: { locale: true, apiToken: false }
```

A named property holding `undefined` is left out.

> [!WARNING]
> Serialized values are written into the HTML and can be read by anyone who loads the page. Secrets belong in properties left off the list.

### `$global.signal`

> <code>[AbortSignal](https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal) | undefined</code>

When `signal` is included in `$global`, Marko will listen to it and automatically clean up any pending async rendering activity when it is aborted.

This is used to, for example, prevent continued rendering after an incoming request is aborted.

### `$global.cspNonce`

> `string | undefined`

Marko writes this [CSP nonce](https://developer.mozilla.org/en-US/docs/Web/HTML/Global_attributes/nonce) as the `nonce` attribute on the `<script>` and `<style>` elements it renders: the [`<html-script>` and `<html-style>`](./core-tag.md#html-script--html-style) tags, the `<style>` element rendered for a [`<style>` tag with dynamic values](./core-tag.md#dynamic-values), and the inline scripts written to stream and resume the page.

An explicit `nonce`, written on the element or supplied by a [spread](./language.md#spread-attributes), takes precedence over the injected value.

A `<script>` or `<style>` rendered in the browser reads `cspNonce` from the client [`$global`](./language.md#global), which holds the properties named in [`serializedGlobals`](#globalserializedglobals).

```js
const cspNonce = crypto.randomUUID();

res.setHeader(
  "Content-Security-Policy",
  `script-src 'nonce-${cspNonce}'; style-src 'nonce-${cspNonce}'`,
);

Template.render({
  $global: { cspNonce, serializedGlobals: ["cspNonce"] },
}).pipe(res);
```

### `$global.renderId`

> `string | undefined`

The `renderId` isolates one render from every other render sharing a runtime in the same document. It always has a value, `"_"` by default.

A template with no `html`, `head`, or `body` tag, compiled with the [`linkAssets`](./lazy-loading.md#bundler-support) compiler option that [`@marko/vite`](https://github.com/marko-js/vite) configures, instead gets a fresh random value on every [`render()`](#templaterenderinput) call, so such renders never collide in one document. [`mount()`](#templatemountinput-node-position) always defaults to `"_"`.

Set an explicit value when several renders of a page template share a document, so each one resumes against its own data.

```js
Template.render({
  $global: { renderId: "cart" },
});
```

> [!WARNING]
> `renderId` and `runtimeId` become JavaScript identifiers in the inline resume-data scripts, so each must start with a letter or underscore and contain only letters, numbers, and underscores. A UUID, or a hyphenated name such as `my-app`, is not a valid value.

### `$global.runtimeId`

> `string | undefined`

The `runtimeId` names the global variable holding the resume data for every render in the document, and defaults to `"M"`. Overriding it isolates multiple copies of Marko sharing a page. It follows the same identifier rule as [`renderId`](#globalrenderid).

Server and browser builds must agree on the value, so it belongs in the bundler configuration rather than an individual render. [`@marko/vite`](https://github.com/marko-js/vite) accepts a `runtimeId` option and bakes it into the generated entries, which apply it to `$global.runtimeId`.


----------

<!-- compiler.md -->

# Compiler API

The `@marko/compiler/core` entry compiles Marko templates into server and browser JavaScript modules, runnable entries, and virtual files.

[Bundler integrations](../introduction/integrations.md#bundlers) handle compilation for applications, while `@marko/compiler/core` targets bundler plugins, test runners, and custom build tools that coordinate asset linking and file watching. Install `@marko/compiler` alongside the matching Marko runtime package.

For standalone tag discovery, directory lookups, and file-change tracking without loading the transform pipeline, use [`@marko/compiler/project`](./compiler-project.md).

```js
import { Compiler } from "@marko/compiler/core";

const compiler = new Compiler();
const html = await compiler.compile("src/pages/catalog.marko");
const dom = await compiler.compile("src/pages/catalog.marko", {
  output: "dom",
});
```

## `new Compiler()`

Construct a `Compiler` directly with combined options for a standalone build, or attach one to an existing [`Project`](./compiler-project.md) to share tag discovery and invalidation across compilers.

```js
import { Project } from "@marko/compiler/project";
import { Compiler } from "@marko/compiler/core";

// Standalone compiler with its own project available as `standalone.project`.
const standalone = new Compiler({ sourceMaps: true });

// Multiple compilers sharing one project for discovery and watch invalidation.
const project = new Project();
const devCompiler = new Compiler(project, {
  optimize: false,
  sourceMaps: true,
});
const prodCompiler = new Compiler(project, {
  optimize: true,
});
```

| Signature                               | Details                                                                                                                                          |
| :-------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------- |
| `new Compiler(options?)`                | Creates a standalone compiler with its own [`Project`](./compiler-project.md), exposed as `compiler.project`. Accepts output and project options |
| `new Compiler(project, outputOptions?)` | Attaches a compiler to an existing [`Project`](./compiler-project.md). Accepts [output options](#compiler-options) only                          |

Construct `Project` and `Compiler` from the same installation of `@marko/compiler`. A single `Compiler` reuses template analysis across HTML, DOM, entry, and module-format outputs, while separate compilers sharing a `Project` keep their own analysis caches and generated files.

## Compilation Methods

### `compile()`

Compiles a template asynchronously and returns a `Promise` resolving to a [`CompileResult`](#compile-result).

| Parameter  | Details                                                                                                              |
| :--------- | :------------------------------------------------------------------------------------------------------------------- |
| `filename` | Path to the template, resolved from `compiler.project.root`. Used for tag discovery, relative imports, and module ID |
| `options`  | Optional [compile options](#modules-and-entries) for this call                                                       |

Unless `source` is provided in `options`, `compile()` reads `filename` through the project's [`fileSystem`](./compiler-project.md#custom-filesystem). Template errors reject with a [`CompileError`](#compileerror), while filesystem and invalid-option errors propagate directly.

Prefer `compile()` whenever the host can await it, since features requiring asynchronous host work use the asynchronous method.

```js
import { Compiler } from "@marko/compiler/core";

const compiler = new Compiler({ root: "/srv/storefront" });
const result = await compiler.compile("src/pages/invoices.marko");
```

### `compileSync()`

Runs the same compilation synchronously on the calling thread and returns a [`CompileResult`](#compile-result) directly. Use `compileSync()` in synchronous hosts such as a CommonJS require hook.

```js
import { Compiler } from "@marko/compiler/core";

const compiler = new Compiler({ root: "/srv/storefront" });
const { code } = compiler.compileSync("src/tags/weather-banner.marko", {
  modules: "cjs",
});
```

### `getRuntimeEntryFiles()`

Returns the array of runtime entry module paths that compiled `"html"` or `"dom"` outputs import for this compiler's [`optimize`](#compiler-options) setting. Bundlers can pass these paths to dependency prebundling.

| Parameter | Details                                 |
| :-------- | :-------------------------------------- |
| `output`  | Target environment, `"html"` or `"dom"` |

```js
const browserRuntimeFiles = compiler.getRuntimeEntryFiles("dom");
```

## Source Tools

Editors, type checkers, and migration tools read and rewrite template source without producing JavaScript. Each of these methods is asynchronous and accepts `source` to work on unsaved text in place of the file on disk.

### `analyze()`

Runs every phase before translation and resolves with an object whose `diagnostics` array holds each problem found, errors included. A template that `compile()` would reject with a [`CompileError`](#compileerror) resolves here with that error's diagnostics.

| Parameter  | Details                                              |
| :--------- | :--------------------------------------------------- |
| `filename` | Template path, resolved from `compiler.project.root` |
| `options`  | Optional `{ source }` overriding the template text   |

```js
import { Compiler } from "@marko/compiler/core";

const compiler = new Compiler();

async function checkBuffer(filename, unsavedText) {
  const { diagnostics } = await compiler.analyze(filename, {
    source: unsavedText,
  });
  return diagnostics.map(({ type, label, file, loc }) => ({
    severity: type,
    message: label,
    file,
    line: loc?.start.line,
  }));
}
```

The compiler keeps each analysis until the template text or a file it read changes, so analyzing an unchanged template again is inexpensive. Report changed files to [`compiler.project.invalidate()`](./compiler-project.md#invalidate) as with compiles.

### `migrate()`

Prints a template as Marko source with its migrations applied, resolving with `{ code, diagnostics }`. Sections that fail to parse print as written.

| Parameter  | Details                                                                                                         |
| :--------- | :-------------------------------------------------------------------------------------------------------------- |
| `filename` | Template path, resolved from `compiler.project.root`                                                            |
| `options`  | Optional `{ source, applyFixes }`. `applyFixes` is a `Map` from a diagnostic's index to the value its fix takes |

Without `applyFixes`, every automatic fix is applied. With it, only the listed fixes are applied, each keyed by the index of its diagnostic. Those indexes match the `diagnostics` that `analyze()` and `migrate()` return for the same source.

```js
async function applyAutomaticFixes(filename, source) {
  const { diagnostics } = await compiler.migrate(filename, { source });
  const applyFixes = new Map();
  diagnostics.forEach((diagnostic, index) => {
    if (diagnostic.fix === true) applyFixes.set(index, undefined);
  });
  return (await compiler.migrate(filename, { source, applyFixes })).code;
}
```

### `stripTypes()`

Prints a template as Marko source with its TypeScript removed and nothing migrated, resolving with `{ code, diagnostics }`. It rejects with a [`CompileError`](#compileerror) when a section fails to parse.

| Parameter  | Details                                                              |
| :--------- | :------------------------------------------------------------------- |
| `filename` | Template path, resolved from `compiler.project.root`                 |
| `options`  | Optional `{ source, rewriteRelativeImportExtensions }` for this call |

Setting `rewriteRelativeImportExtensions` points each relative import of a `.ts`, `.mts`, or `.cts` file at the `.js`, `.mjs`, or `.cjs` file TypeScript emits for it, matching the TypeScript compiler option of the same name.

```js
const { code } = await compiler.stripTypes("src/tags/seat-map.marko", {
  rewriteRelativeImportExtensions: true,
});
```

## Modules and Entries

Per-call compile options select whether `compile()` or `compileSync()` emits a template module or a runnable entry, choose the module format, or override template source text.

| Option    | Default     | Details                                                                                                                     |
| :-------- | :---------- | :-------------------------------------------------------------------------------------------------------------------------- |
| `output`  | `"html"`    | Compiles a template module for the server (`"html"`) or browser (`"dom"`). Mutually exclusive with `entry`                  |
| `entry`   | `undefined` | Compiles an entry point (`"server"`, `"client"`, or `"load"`). Mutually exclusive with `output`                             |
| `modules` | `"esm"`     | Module format for this output and its generated scripts (`"esm"` or `"cjs"`). Subsequent calls default to `"esm"` again     |
| `source`  | `undefined` | Overrides template source text for this single call. Imported templates continue reading through the project's `fileSystem` |

Each `output` and `entry` value produces a distinct artifact for [targeted compilation](../explanation/targeted-compilation.md).

| Mode              | Purpose                                                                                                                                                             |
| :---------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `output: "html"`  | Server module exporting a template with [`render()`](./template.md#templaterenderinput). Also reports lazily imported child entries when `linkAssets` is set        |
| `output: "dom"`   | Browser module exporting a template with [`mount()`](./template.md#templatemountinput-node-position) and client update logic                                        |
| `entry: "server"` | Server page entry wrapping the template with [`linkAssets`](#linking-assets) flushing and recording its `"client"` entry in `result.entries`. Requires `linkAssets` |
| `entry: "client"` | Browser page entry collecting interactive client modules and [assets](#built-in-assets) reachable from the page                                                     |
| `entry: "load"`   | Browser entry for a [lazily loaded](./lazy-loading.md) template. Requires `linkAssets`                                                                              |

```js
import { Compiler } from "@marko/compiler/core";

const compiler = new Compiler({
  root: "/srv/storefront",
  linkAssets: "virtual:marko-assets",
});

const serverEntry = await compiler.compile("src/pages/catalog.marko", {
  entry: "server",
});
const serverModule = await compiler.compile("src/pages/catalog.marko");
const clientEntry = await compiler.compile("src/pages/catalog.marko", {
  entry: "client",
});
```

Passing `source` overrides only the root template for that single call. To share unsaved edits across imported templates and multiple compiles, supply a custom [`fileSystem`](./compiler-project.md#custom-filesystem) reflecting those edits and report changed paths to [`project.invalidate()`](./compiler-project.md#invalidate).

## Linking Assets

The `linkAssets` option connects server rendering with browser bundles and [lazy loading](./lazy-loading.md). Set `linkAssets` to the module specifier (typically an absolute or virtual module ID) that server entries and lazy-loading server modules import.

That module must export `flush($global, type, id)`.

| Parameter | Type                      | Details                                                                                                                        |
| :-------- | :------------------------ | :----------------------------------------------------------------------------------------------------------------------------- |
| `$global` | `Record<string, unknown>` | The active render's [`$global`](./template.md#inputglobal) object                                                              |
| `type`    | `"block" \| "defer"`      | `"block"` requests render-blocking HTML tags such as stylesheets. `"defer"` requests deferred HTML tags such as module scripts |
| `id`      | `string`                  | Asset identifier matching `entry.id` from [`result.entries`](#compile-result)                                                  |

`flush()` returns an HTML string containing the tags for that entry and type, or an empty string when none apply. Server renders flush blocking tags before deferred tags inside `<head>` or ahead of the first streamed chunk, and write lazy-loaded trigger scripts when a lazily imported tag renders.

Compiling server outputs discovers every browser entry required by the build.

1. Compiling a page with `{ entry: "server" }` emits `{ kind: "client", file, id }` in `result.entries`.
2. Compiling a template as a server module emits `{ kind: "load", file, id }` in `result.entries` for each template imported with `with { load }`.
3. For each recorded entry, compile `entry.file` with `{ entry: entry.kind }`, bundle the browser output, and store its blocking and deferred HTML tags in a manifest keyed by `entry.id`.

When `linkAssets` is omitted, `result.entries` is empty and `with { load }` imports compile as eager imports. With `linkAssets` enabled, templates without `html`, `head`, or `body` elements also generate a fresh [`$global.renderId`](./template.md#globalrenderid) per render so multiple embeds can coexist in one document.

```js
/* build-assets.js */
import path from "node:path";
import { Compiler } from "@marko/compiler/core";

const compiler = new Compiler({
  linkAssets: path.resolve("asset-runtime.js"),
});

const pendingEntries = new Map();
const page = "src/pages/dashboard.marko";

const serverEntry = await compiler.compile(page, { entry: "server" });
const serverModule = await compiler.compile(page);

for (const item of [...serverEntry.entries, ...serverModule.entries]) {
  pendingEntries.set(item.id, item);
}

for (const { kind, file, id } of pendingEntries.values()) {
  const browserEntry = await compiler.compile(file, { entry: kind });
  // Bundle `browserEntry.code` and write its `<link>` and `<script>` tags
  // into `dist/asset-manifest.json` under `id`.
}
```

```js
/* asset-runtime.js */
import manifest from "./dist/asset-manifest.json" with { type: "json" };

export function flush($global, type, id) {
  return manifest[id]?.[type] ?? "";
}
```

## Compiler Options

Output options configure `new Compiler(project, outputOptions)` and standalone `new Compiler(options)`. Standalone `new Compiler(options)` also accepts every [project option](./compiler-project.md#project-options) (`root`, `translator`, `fileSystem`, `taglibs`, and `immutablePackages`).

| Option       | Type                                                | Default     | Details                                                                                                       |
| :----------- | :-------------------------------------------------- | :---------- | :------------------------------------------------------------------------------------------------------------ |
| `optimize`   | `boolean \| { knownTemplates?: readonly string[] }` | Environment | Compiles for production with the production runtime and shortened identifiers                                 |
| `runtimeId`  | `string`                                            | `undefined` | Namespaces the page runtime global when multiple Marko runtimes share one document                            |
| `sourceMaps` | `boolean`                                           | `false`     | Populates `result.map` on template module compiles and `file.map` on extracted files                          |
| `linkAssets` | `string`                                            | `undefined` | Module specifier exporting [`flush($global, type, id)`](#linking-assets) for server entries and lazy loading  |

When `optimize` is omitted, `new Compiler()` reads the environment once at construction time. In browsers it defaults to `false`. In Node.js, a nonempty `MARKO_DEBUG` takes precedence (`"false"` or `"0"` enables `optimize`, while any other nonempty value disables it). When `MARKO_DEBUG` is unset or empty, `optimize` is enabled if `NODE_ENV` is nonempty and set to any value other than `"development"`, and defaults to `false` otherwise.

`runtimeId` must start with a letter or underscore and contain only letters, numbers, and underscores. Server and browser builds must share the same `runtimeId`. See [`$global.runtimeId`](./template.md#globalruntimeid).

### Production IDs

Use `optimize: true` for independent builds, worker processes, and persistent caches, where deterministic hashed IDs let each process compile templates in any order.

For shorter IDs, pass a fixed list of absolute template paths in `optimize.knownTemplates`. Use one compiler for the server and browser outputs so they share template analysis.

```js
import path from "node:path";
import { Compiler } from "@marko/compiler/core";

const knownTemplates = [
  path.resolve("src/pages/catalog.marko"),
  path.resolve("src/pages/dashboard.marko"),
];
const compiler = new Compiler({ optimize: { knownTemplates } });

const page = knownTemplates[0];
const html = await compiler.compile(page);
const dom = await compiler.compile(page, { output: "dom" });
```

Each template's position in the list determines its ID. Templates outside the list use hashed IDs. Include the ordered list in persistent cache keys.

### Built-in Assets

When compiling `{ entry: "client" }`, Marko automatically carries side-effect imports from server-only templates whose extensions match standard stylesheets (`.css`, `.css.js`, `.css.mjs`, `.css.cjs`, `.css.ts`, `.css.mts`, `.css.cts`, `.less`, `.sass`, `.scss`, `.styl`, `.stylus`, `.pcss`, `.postcss`, `.sss`), images (`.png`, `.jpg`, `.jpeg`, `.gif`, `.svg`, `.ico`, `.webp`, `.avif`), media (`.mp4`, `.webm`, `.ogg`, `.mp3`, `.wav`, `.flac`, `.aac`), and fonts (`.woff`, `.woff2`, `.eot`, `.ttf`, `.otf`).

## Compile Result

Every successful `compile()` and `compileSync()` call returns a `CompileResult` object.

| Property            | Type                                                                | Details                                                                                                            |
| :------------------ | :------------------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------- |
| `code`              | `string`                                                            | Compiled JavaScript output                                                                                         |
| `map`               | `SourceMap \| string \| null`                                       | Source map object or JSON string when `sourceMaps: true` on template module compiles. Entries always return `null` |
| `api`               | `"tags" \| "class"`                                                 | Component API used by the compiled template                                                                        |
| `diagnostics`       | `readonly Diagnostic[]`                                             | Warnings, deprecations, and suggestions reported during compilation                                                |
| `dependencies`      | `Dependencies`                                                      | Opaque read record for file watching, visited with [`forEachDependency()`](#dependency-tracking)                   |
| `files`             | `readonly VirtualFile[]`                                            | Every generated module imported directly or transitively by `code`                                                 |
| `sideEffectImports` | `readonly string[]`                                                 | Requests imported for side effects alone, to preserve during tree shaking                                          |
| `entries`           | `readonly { kind: "client" \| "load"; file: string; id: string }[]` | Browser entries required by this compile when [`linkAssets`](#linking-assets) is configured                        |

When `sourceMaps: true`, a `SourceMap` object includes `version`, `sources`, `names`, `mappings`, and optional `file`, `sourceRoot`, and `sourcesContent` fields.

## Diagnostics and Errors

### `Diagnostic`

Non-fatal messages appear in `result.diagnostics`, while fatal template errors appear in [`CompileError.diagnostics`](#compileerror).

| Property | Type                                                                                         | Details                                                                                    |
| :------- | :------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------- |
| `type`   | `"error" \| "warning" \| "deprecation" \| "suggestion"`                                      | Severity classification. Match programmatically on `type` since message wording can change |
| `label`  | `string`                                                                                     | Human-readable description of the diagnostic                                               |
| `file`   | `string`                                                                                     | Absolute path of the template where the diagnostic originated                              |
| `loc`    | `{ start: { line: number; column: number }; end: { line: number; column: number } } \| null` | 1-based line numbers and 0-based UTF-16 code-unit columns                                  |
| `fix`    | `boolean \| DiagnosticFix`                                                                   | `true` when [`migrate()`](#migrate) fixes it automatically, or the choice its fix asks for |

A `DiagnosticFix` describes the choice a fix needs before `migrate()` applies it. It is either `{ type: "confirm", message, initialValue? }` for a yes or no answer, or `{ type: "select", message, options, initialValue? }` for one of several `options`, each a `{ value, label? }` object.

### `CompileError`

When a template fails to parse, analyze, or translate, `compile()` rejects with (and `compileSync()` throws) a `CompileError` carrying fields aligned with bundler error reporting.

| Property       | Type                                                          | Details                                                                                                                                          |
| :------------- | :------------------------------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`         | `"CompileError"`                                              | Error class name                                                                                                                                 |
| `message`      | `string`                                                      | Single-line summary naming the first error, its file position, and the count of any additional errors                                            |
| `id`           | `string`                                                      | Absolute path of the compiled template                                                                                                           |
| `loc`          | `{ file: string; line: number; column: number } \| undefined` | Start location of the first error (1-based `line`, 0-based UTF-16 `column`), which can point to an imported template analyzed during compilation |
| `frame`        | `string \| undefined`                                         | Formatted code frame around the first error                                                                                                      |
| `stack`        | `string`                                                      | Equal to `"CompileError: <message>"` so tools printing `frame` and `stack` avoid duplicate traces                                                |
| `diagnostics`  | `readonly Diagnostic[]`                                       | Every error found during the compile                                                                                                             |
| `dependencies` | `Dependencies \| undefined`                                   | Paths read before the compile failed, enabling watchers to recompile once a missing tag or broken file is fixed                                  |
| `cause`        | `unknown`                                                     | Underlying error when wrapping a resolver or plugin failure                                                                                      |

```js
import {
  Compiler,
  CompileError,
  forEachDependency,
} from "@marko/compiler/core";

const compiler = new Compiler();
const watched = new Map();

try {
  await compiler.compile("src/pages/report.marko", { output: "dom" });
} catch (err) {
  if (err instanceof CompileError) {
    if (err.dependencies) {
      forEachDependency(err.dependencies, (file, kind) => {
        watched.set(file, kind);
      });
    }
    console.error(err.frame ?? err.message);
  } else {
    throw err;
  }
}
```

## Generated Files

Compiling a template can emit companion virtual modules such as extracted `<style>` stylesheets, lazy-loading split chunks, and helper scripts. Compiled code imports each generated file relative to the importer using the query format `<relative template path>?marko-virtual=<suffix>` (for example `./catalog.marko?marko-virtual=.module.css`).

Every generated module imported by `result.code`, including modules imported through other generated modules, is returned in `result.files`. Ordinary `.marko` imports produce their own compile results.

| Property            | Type                             | Details                                                                           |
| :------------------ | :------------------------------- | :-------------------------------------------------------------------------------- |
| `id`                | `string`                         | Absolute path of the owning template plus `?marko-virtual=<suffix>`               |
| `code`              | `string`                         | Generated module source code                                                      |
| `map`               | `SourceMap \| string \| null`    | Source map when `sourceMaps: true`, otherwise `null`                              |
| `sideEffectImports` | `readonly string[] \| undefined` | Side-effect import requests relative to this generated module, omitted when empty |

Within a single compiler configuration and source revision, every producer emitting the same virtual ID agrees on its contents. A page compile can generate lazy modules anchored beside a child template whose own standalone compile has no imports for them.

### `resolveVirtualFile()`

Resolves a generated module import request into its canonical virtual ID, owning template path, and logical filename for bundler loader rules.

| Parameter  | Details                                                                                           |
| :--------- | :------------------------------------------------------------------------------------------------ |
| `request`  | Relative virtual import request or absolute virtual module ID. Extra query parameters are ignored |
| `importer` | Absolute path of the importing module. Optional when `request` is already an absolute ID          |

Returns `{ id, owner, filename }`, or `undefined` when `request` is unresolvable or omits the virtual query.

| Field      | Details                                                                         |
| :--------- | :------------------------------------------------------------------------------ |
| `id`       | Key matching `VirtualFile.id` in `result.files`                                 |
| `owner`    | Absolute path of the declaring `.marko` template where relative imports resolve |
| `filename` | `owner` concatenated with the virtual suffix (such as `/app/catalog.marko.css`) |

### `isVirtualFile()`

Returns `true` when `id` matches a Marko virtual file request, accepting either a full module ID or a bare resource query such as `"?marko-virtual=.css"`.

```js
import {
  Compiler,
  isVirtualFile,
  resolveVirtualFile,
} from "@marko/compiler/core";

const compiler = new Compiler({ sourceMaps: true });
const virtualFiles = new Map();

const dom = await compiler.compile("src/pages/catalog.marko", {
  output: "dom",
});
for (const file of dom.files) {
  virtualFiles.set(file.id, file);
}

function loadModule(request, importer) {
  if (!isVirtualFile(request)) return;
  const resolved = resolveVirtualFile(request, importer);
  if (!resolved) return;
  const file = virtualFiles.get(resolved.id);
  if (!file) throw new Error(`Missing generated module ${resolved.id}`);
  return file;
}
```

### Caching Modules

Bundler integrations should manage virtual modules with a few invariants in mind.

- Cache `result.files` alongside `result.code` and restore both together on cache hits.
- Scope virtual module stores to a single compiler configuration. When replacing a cached compile result, retain generated files still referenced by other active results.
- When caching generated modules individually, attach the producing transform's dependencies to each generated module, since a change to a descendant template can alter generated code while keeping the same ID.
- Bundlers that assign custom virtual IDs should keep relative imports and asset URLs anchored at `owner`.
- Handle missing generated modules explicitly before falling back to reading the `.marko` file as CSS or JavaScript. A dependency optimizer that externalizes inline styles from a DOM build can recover them by recompiling `owner` with the same DOM options and source. For generated scripts, rerun the producing transform with the same input and options or report the missing module.
- Preserve every request listed in `result.sideEffectImports` and each virtual file's `sideEffectImports` during tree shaking, resolving each request from the module that imports it.

## Dependency Tracking

A `Compiler` caches each template's analysis and reuses it across `"html"`, `"dom"`, entry compiles, and module formats until a change invalidates that template or one of its dependencies. Failed compiles leave no cached analysis entry.

Both `CompileResult.dependencies` and `CompileError.dependencies` carry an opaque dependency record covering every file, missing path, and directory read during compilation, including reads of transitively loaded templates even on cache hits. Visit them with `forEachDependency()`, which is exported from both `@marko/compiler/core` and [`@marko/compiler/project`](./compiler-project.md#foreachdependency).

```js
import { Compiler, forEachDependency } from "@marko/compiler/core";

const compiler = new Compiler();
const seen = new WeakSet();
const watched = new Set();

const result = await compiler.compile("src/pages/catalog.marko", {
  output: "dom",
});
forEachDependency(
  result.dependencies,
  (filePath, kind) => {
    watched.add(`${kind}:${filePath}`);
  },
  seen,
);

// When a file watcher reports edits, additions, or removals
const affectedTemplates = await compiler.project.invalidate([
  "src/tags/inventory-badge.marko",
]);
```

Pass a shared `WeakSet` as the third argument to `forEachDependency()` across calls so shared ancestor layers are visited once. See [`Project` change tracking](./compiler-project.md#watching-changes) for watcher invalidation, disk revalidation, and package installs.


----------

<!-- compiler-project.md -->

# Compiler Project API

The `@marko/compiler/project` entry provides tag discovery, directory lookups, API detection, and change tracking for Marko tooling.

It resolves [custom tags](./custom-tag.md) and tracks workspace files without loading the compiler transform pipeline. Language servers, type checkers, linters, and build tools can construct a `Project` directly and share it across multiple [`Compiler`](./compiler.md) instances.

```js
import { Project, forEachDependency } from "@marko/compiler/project";

const project = new Project();
const lookup = project.lookup("src/routes");
const toggle = lookup.get("plan-toggle");
const typeRequest = lookup.importFor(
  "src/routes/pricing.marko",
  "plan-toggle",
  "type",
);
const digest = lookup.digest;
const watched = new Map();

forEachDependency(lookup.dependencies, (filePath, kind) => {
  watched.set(filePath, kind);
});
```

## `new Project()`

Creates a discovery and change-tracking scope rooted at a project directory.

```js
import { Project } from "@marko/compiler/project";

const project = new Project({
  root: "/srv/billing-app",
  immutablePackages: true,
});
```

When `root` is omitted, relative paths passed to `Project` and its attached compilers resolve from the working directory captured when `@marko/compiler` loads, while template IDs resolve relative to the nearest enclosing `package.json` directory (falling back to that working directory). Passing `new Project({ root })` uses `root` for path resolution, `package.json` discovery, and template IDs alike. Server and browser builds must share the same `root` so generated template IDs agree.

A constructed `Project` exposes two read-only properties.

| Property         | Type                | Details                                                                                                     |
| :--------------- | :------------------ | :---------------------------------------------------------------------------------------------------------- |
| `root`           | `string`            | Resolved absolute root directory for this project                                                           |
| `discoveryNames` | `readonly string[]` | Entry names (`"package.json"`, `"marko.json"`, and the translator's `tagDiscoveryDirs`) that affect lookups |

### Project Options

| Option              | Type                                                                            | Default       | Details                                                                                                                                   |
| :------------------ | :------------------------------------------------------------------------------ | :------------ | :---------------------------------------------------------------------------------------------------------------------------------------- |
| `root`              | `string`                                                                        | Process `cwd` | Base directory for path resolution, template IDs, and `package.json` discovery                                                            |
| `translator`        | `string \| Translator`                                                          | Detected      | Translator module request or loaded translator object. Defaults to the Marko runtime listed in `package.json` at or above `root`          |
| `fileSystem`        | [`FileSystem`](#custom-filesystem)                                              | Node `fs`     | Synchronous filesystem implementation for virtual or in-memory files                                                                      |
| `taglibs`           | `readonly (string \| readonly [id: string, taglib: Record<string, unknown>])[]` | `[]`          | Additional tag libraries scoped only to this project, given as package names, paths from `root`, or inline `[id, taglib]` pairs           |
| `immutablePackages` | `boolean`                                                                       | `false`       | Fingerprints versioned `node_modules` packages by version, install path, and taglib config during [`lookup.digest`](#tree-fingerprinting) |

When passing an inline `[id, taglib]` tuple in `taglibs`, `id` serves as the file path from which relative paths inside `taglib` resolve.

When running in an environment where module loading is unavailable (such as a browser), pass a loaded `Translator` object directly (for example from `@marko/runtime-tags/translator` or `marko/translator` matching the `@marko/compiler` release).

### Custom FileSystem

Passing `fileSystem` redirects every filesystem read for the project and its attached compilers through a synchronous `fs`-compatible object.

| Method         | Required | Signature                                                                                           | Details                                                                              |
| :------------- | :------- | :-------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------- |
| `statSync`     | Yes      | `(path: string) => { isFile(): boolean; isDirectory(): boolean; mtimeMs: number; ctimeMs: number }` | Returns file metadata and throws for missing paths                                   |
| `readFileSync` | Yes      | `(path: string, encoding: "utf8") => string`                                                        | Returns UTF-8 file contents                                                          |
| `readdirSync`  | Yes      | `(path: string) => string[]`                                                                        | Returns entry names in a directory                                                   |
| `realpathSync` | No       | `(path: string) => string`                                                                          | Resolves symlinks in installed package paths. When omitted, paths stay as discovered |

The compiler may call `fileSystem` methods synchronously any number of times in arbitrary order, so results must remain consistent regardless of which compile requested them.

## Tag Lookups

`project.lookup(dir)` returns a read-only `Lookup` describing every tag visible to templates in `dir` (resolved from `project.root`).

Discovery is lazy. Read `lookup.tags` or `lookup.digest` before enumerating `lookup.dependencies` so all relevant paths are recorded. Obtain a fresh lookup by calling `project.lookup(dir)` again after reporting file changes.

| Member                         | Type                  | Details                                                                                              |
| :----------------------------- | :-------------------- | :--------------------------------------------------------------------------------------------------- |
| `tags`                         | `readonly Tag[]`      | Sorted list of all discovered tags in scope                                                          |
| `get(name)`                    | `Tag \| undefined`    | Returns the [`Tag`](#tag-records) record for `name`, or `undefined`                                  |
| `importFor(from, name, kind?)` | `string \| undefined` | Returns an import specifier relative to `from`. The default `kind` is `"value"`                      |
| `digest`                       | `number`              | Numeric fingerprint for this lookup's resolved discovery within a fixed project configuration        |
| `error`                        | `string \| undefined` | Error message when a `marko.json` or tag library configuration fails to load                         |
| `forceAPI`                     | `"tags" \| undefined` | Component API enforced by the translator or directory                                                |
| `fallbackAPI`                  | `"tags" \| "class"`   | Default component API when template syntax is ambiguous                                              |
| `dependencies`                 | `Dependencies`        | Opaque record of reads made by this lookup, visited with [`forEachDependency()`](#foreachdependency) |

`importFor()` resolves the tag in the lookup’s directory and returns the runtime import relative to the file emitting it. The file path `from` resolves from `project.root` and can be in a different directory. Pass `"type"` as the third argument to prefer `tag.types` when present.

```js
import { Project } from "@marko/compiler/project";

const project = new Project();
const lookup = project.lookup("src/pages");

if (lookup.error) {
  console.error(lookup.error);
}

const picker = lookup.get("currency-picker");
const runtimeImport = lookup.importFor("src/pages/billing.marko", "currency-picker");
```

### Tag Records

Each `Tag` returned by `lookup.tags` or `lookup.get(name)` is a read-only record.

| Property         | Type                                            | Details                                                                             |
| :--------------- | :---------------------------------------------- | :---------------------------------------------------------------------------------- |
| `name`           | `string`                                        | Tag name                                                                            |
| `filePath`       | `string`                                        | Path to the file declaring the tag                                                  |
| `taglibId`       | `string`                                        | Identifier of the owning tag library                                                |
| `packageName`    | `string \| undefined`                           | Package name when discovered from an installed package                              |
| `template`       | `string \| undefined`                           | Absolute path to the `.marko` template file                                         |
| `types`          | `string \| undefined`                           | Absolute path to a `.d.marko` or `.d.ts` type definition file                       |
| `native`         | `boolean`                                       | `true` for native HTML, SVG, and MathML elements                                    |
| `hasHooks`       | `boolean`                                       | `true` when compiler hooks compile the tag, which importing its file directly skips |
| `parseOptions`   | `object \| undefined`                           | Parser flags (`text`, `statement`, `openTagOnly`, `rawOpenTag`)                     |

### Supporting Files

`matchSupportingFiles(filename, entries, kinds, api)` matches adjacent [supporting files](./custom-tag.md#supporting-files) against an existing directory listing without additional filesystem calls.

| Parameter  | Type                | Details                                             |
| :--------- | :------------------ | :-------------------------------------------------- |
| `filename` | `string`            | Template filename or path                           |
| `entries`  | `readonly string[]` | Directory entry names from the template's folder    |
| `kinds`    | `readonly K[]`      | Supporting file kinds to match, such as `["style"]` |
| `api`      | `"tags" \| "class"` | Template API (`"tags"` for Marko 6)                 |

Returns an object mapping each matched kind to its filename. For `index.marko`, both prefixed names (`index.style.css`) and bare names (`style.css`) match.

```js
import { matchSupportingFiles } from "@marko/compiler/project";

const matched = matchSupportingFiles(
  "src/tags/plan-toggle/index.marko",
  ["index.marko", "style.css", "notes.md"],
  ["style"],
  "tags",
);
// { style: "style.css" }
```

## API Detection

Tools that already parse templates can determine a template's component API by combining its directory lookup with host-supplied syntax inspection (shown below as `detectSyntax(parsed)` pseudocode).

```js
const lookup = project.lookup("src/routes");
// `detectSyntax(parsed)` is host pseudocode inspecting the parsed template for API-specific syntax.
const api = lookup.forceAPI ?? detectSyntax(parsed) ?? lookup.fallbackAPI;
```

In Marko 6 projects using `@marko/runtime-tags/translator`, `forceAPI` and `fallbackAPI` are both `"tags"`. In multi-version projects using [Marko 5 interoperability](../guide/marko-5-interop.md), `forceAPI` is `"tags"` inside discovered `tags/` trees and `undefined` elsewhere, while `fallbackAPI` supplies the directory's default when template syntax is ambiguous.

Neither property reads or parses template source files. The compiler still checks for conflicting syntax when the directory requires the Tags API.

## Tree Fingerprinting

`lookup.digest` produces a numeric fingerprint of resolved tag discovery within a fixed project configuration. It stays stable when the project directory moves as a unit and ignores unrelated edits such as template body changes.

When scanning a workspace tree, start at `project.root` and look up directories containing any entry listed in `project.discoveryNames`. All other directories inherit their parent directory's lookup. To fingerprint multiple folders together, pair each directory path relative to `project.root` with its `lookup.digest` in a stable sorted order.

```js
import fs from "node:fs";
import path from "node:path";
import { Project } from "@marko/compiler/project";

const project = new Project();
const names = new Set(project.discoveryNames);
const ignoredDirs = new Set(["node_modules", ".git"]);
const fingerprints = [];

function walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  if (dir === project.root || entries.some((entry) => names.has(entry.name))) {
    const rel =
      path.relative(project.root, dir).replaceAll(path.sep, "/") || ".";
    fingerprints.push([rel, project.lookup(dir).digest]);
  }
  for (const entry of entries) {
    if (entry.isDirectory() && !ignoredDirs.has(entry.name)) {
      walk(path.join(dir, entry.name));
    }
  }
}

walk(project.root);
fingerprints.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
```

A persistent cache should also include the target directory, tool version, inline `taglibs` configuration, and any directly provided `Translator` module in its cache key.

## Watching Changes

### `forEachDependency()`

Visits every filesystem read recorded on a `Lookup` or [`CompileResult`](./compiler.md#compile-result), including transitively loaded templates even on cache hits.

```js
forEachDependency(
  dependencies,
  (filePath, kind) => {
    // Register watch targets for files, missing paths, and directories.
  },
  seen,
);
```

| Parameter      | Type                                                               | Details                                                                      |
| :------------- | :----------------------------------------------------------------- | :--------------------------------------------------------------------------- |
| `dependencies` | `Dependencies`                                                     | Opaque dependency object from a `Lookup`, `CompileResult`, or `CompileError` |
| `visit`        | `(path: string, kind: "file" \| "missing" \| "directory") => void` | Callback invoked for each recorded dependency                                |
| `seen`         | `WeakSet<Dependencies>`                                            | Optional shared set so common ancestor layers are visited once across calls  |

Each visited `kind` specifies how a watcher monitors `path`.

| Kind          | Meaning                                                                              |
| :------------ | :----------------------------------------------------------------------------------- |
| `"file"`      | Existing file read during discovery or compilation                                   |
| `"missing"`   | Path checked and absent, where creating the file alters discovery or compilation     |
| `"directory"` | Directory listed for tags or supporting files, where added or removed entries matter |

A single path may appear across multiple templates. Share one `WeakSet` across calls to `forEachDependency()` when walking several lookups or compiles to visit common ancestors once.

### `invalidate()`

Reports filesystem additions, edits, removals, or directory renames to the project and returns a `Promise<string[]>` listing the affected template paths.

| Parameter | Type                         | Details                                                           |
| :-------- | :--------------------------- | :---------------------------------------------------------------- |
| `paths`   | `string \| Iterable<string>` | One or more changed paths, absolute or relative to `project.root` |

`invalidate()` takes effect synchronously for the project and every attached [`Compiler`](./compiler.md) before the returned promise settles. Report each change once per `Project` and share the returned template list across consumers. Call `project.lookup(dir)` again after invalidation to read updated discovery state.

For symlinked workspace packages, report changes using the real paths reported by `forEachDependency()`.

```js
import { Project, forEachDependency } from "@marko/compiler/project";

const project = new Project();
const seen = new WeakSet();
const watched = new Map();

const lookup = project.lookup("src/routes");
void lookup.digest;
forEachDependency(
  lookup.dependencies,
  (filePath, kind) => {
    watched.set(filePath, kind);
  },
  seen,
);

async function onFilesChanged(changedPaths) {
  const affectedTemplates = await project.invalidate(changedPaths);
  const nextLookup = project.lookup("src/routes");
  return { affectedTemplates, digest: nextLookup.digest };
}
```

### `revalidate()`

Checks all tracked files, missing paths, and directories through `fileSystem` when no file watcher is running, along with the lockfiles and package manager state that an [install](#installs) writes, returning a `Promise<string[]>` of affected template paths. Like `invalidate()`, changes take effect synchronously before the returned promise settles.

```js
import { Project } from "@marko/compiler/project";

const project = new Project();
let lookup = project.lookup("src/routes");
void lookup.digest;

async function refreshFromDisk() {
  const affectedTemplates = await project.revalidate();
  lookup = project.lookup("src/routes");
  return { affectedTemplates, digest: lookup.digest };
}
```

## Installed Packages

`Project` tracks workspace files and linked packages outside `node_modules` while skipping per-file watches inside `node_modules`. An install is reported as a single change instead, after which every lookup and compiled template analysis is read again across the project and each attached [`Compiler`](./compiler.md).

### Installs

Passing a lockfile, a package manager state file, or any path inside an installed package to [`invalidate()`](#invalidate) reports an install, and the returned list holds every template compiled so far. Paths in a tool's own directory under `node_modules`, such as `node_modules/.cache`, are treated as ordinary files.

[`revalidate()`](#revalidate) detects an install on its own by comparing the paths from [`getInstallStatePaths()`](#getinstallstatepaths) with their state when the project was created or last installed.

```js
import { Project } from "@marko/compiler/project";

const project = new Project();

// With a file watcher that covers the lockfile.
async function onLockfileChanged(lockfilePath) {
  return project.invalidate(lockfilePath);
}

// Between builds, with no watcher running.
async function beforeBuild() {
  return project.revalidate();
}
```

When switching to a different translator, construct a new `Project`.

### `immutablePackages`

By default, `lookup.digest` scans tag directories inside installed packages. Setting `immutablePackages: true` on `new Project()` fingerprints versioned packages in `node_modules` by package version, installation path, and taglib configuration, skipping directory listings inside those packages. Project tags, unversioned packages, and linked packages outside `node_modules` continue to be scanned.

Enable `immutablePackages: true` only when the host's cache key already tracks installed tag changes, since a patch that adds a tag without changing the package version leaves `lookup.digest` unchanged.

### `getInstallStatePaths()`

Returns an array of candidate lockfile and package manager state paths (covering pnpm, npm, Yarn, and Bun) from `root` upward to the repository root (`.git`) or user home directory, without reading file contents.

| Parameter | Type     | Details                                   |
| :-------- | :------- | :---------------------------------------- |
| `root`    | `string` | Project directory to start searching from |

Returned paths include files that may be absent on disk. Persistent hosts hash the contents of existing files, watch missing paths for creation, include any patch inputs outside the lockfile in their cache key, and pass a changed path to `project.invalidate()`.

```js
import crypto from "node:crypto";
import fs from "node:fs";
import { Project, getInstallStatePaths } from "@marko/compiler/project";

const project = new Project({ immutablePackages: true });

function hashInstallState() {
  const hash = crypto.createHash("sha256");
  for (const filePath of getInstallStatePaths(project.root)) {
    if (fs.existsSync(filePath)) {
      hash.update(filePath);
      hash.update(fs.readFileSync(filePath));
    }
  }
  return hash.digest("hex");
}

async function onInstallChanged(changedPath) {
  await project.invalidate(changedPath);
  return hashInstallState();
}
```
