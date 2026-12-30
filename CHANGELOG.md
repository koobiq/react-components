# Changelog

## [0.40.0](https://github.com/koobiq/react-components/compare/0.39.0...0.40.0) (2026-12-30)


### 🚀 Features

* **Breadcrumbs:** add dropdownContent for collapsed items (DS-3913) ([#552](https://github.com/koobiq/react-components/issues/552)) ([e754dbf](https://github.com/koobiq/react-components/commit/e754dbf87475cf5e0e329476238d5a6e03a4481c))
* **ClampedList:** overflow-based collapse (DS-5637) ([#553](https://github.com/koobiq/react-components/issues/553)) ([67ab14e](https://github.com/koobiq/react-components/commit/67ab14e376b508972f6f10f960af780b75cb1f79))
* **components:** add AppSwitcher component (DS-5243) ([#562](https://github.com/koobiq/react-components/issues/562)) ([2dc96e0](https://github.com/koobiq/react-components/commit/2dc96e0494de71b667b4673035f832f8d56598de))
* **components:** add FilterBar component ([#570](https://github.com/koobiq/react-components/issues/570)) ([6e61efa](https://github.com/koobiq/react-components/commit/6e61efa7699c7e7925b05498d806293e6104ad97))
* **components:** add NotificationCenter component (DS-5252) ([#567](https://github.com/koobiq/react-components/issues/567)) ([ae189de](https://github.com/koobiq/react-components/commit/ae189de4467ac939192da3153b90607c73ae8dd4))
* **components:** highlight search matches by default in search dropdowns (DS-5590) ([#576](https://github.com/koobiq/react-components/issues/576)) ([4494048](https://github.com/koobiq/react-components/commit/44940482ff72753d1bd1bf0821d4c0948df826ac))
* **ContentPanel:** add `isDocked` prop (DS-5684) ([#571](https://github.com/koobiq/react-components/issues/571)) ([28831da](https://github.com/koobiq/react-components/commit/28831daadb5092cdea92be48509904738cf0125c))
* **form-field:** hide placeholder in disabled and read-only fields (DS-5564) ([#581](https://github.com/koobiq/react-components/issues/581)) ([b90b7b6](https://github.com/koobiq/react-components/commit/b90b7b6628b86bbd616d20d015f4907f4deca336))
* **Popover:** add virtual anchor positioning via getTargetRect (DS-5426) ([#579](https://github.com/koobiq/react-components/issues/579)) ([fbdbace](https://github.com/koobiq/react-components/commit/fbdbace3828ce040bb670d89ca10f1b8888a5005))
* **SidePanel:** resize from the inner edge (DS-2758) ([#555](https://github.com/koobiq/react-components/issues/555)) ([5325883](https://github.com/koobiq/react-components/commit/532588303830a800294625f605b3146bb6daba50))
* **Toggle:** add isIndeterminate mixed state (#DS-5425) ([#549](https://github.com/koobiq/react-components/issues/549)) ([82a2ae9](https://github.com/koobiq/react-components/commit/82a2ae9121cb280494c375e2b605eed25f246f73)), closes [#DS-5425](https://github.com/koobiq/react-components/issues/DS-5425) [#DS-5425](https://github.com/koobiq/react-components/issues/DS-5425) [#DS-5425](https://github.com/koobiq/react-components/issues/DS-5425) [#DS-5425](https://github.com/koobiq/react-components/issues/DS-5425) [#DS-5425](https://github.com/koobiq/react-components/issues/DS-5425) [#DS-5425](https://github.com/koobiq/react-components/issues/DS-5425)
* **Visual:** add Visual for library pictures (DS-2750) ([#557](https://github.com/koobiq/react-components/issues/557)) ([1fef2a3](https://github.com/koobiq/react-components/commit/1fef2a34ebf6820a0b7d0ddac7a8ea64fc0bcb5f))


### 🐞 Bug Fixes

* **Button, IconButton:** keep triggers active while overlay is open (DS-4281) ([#580](https://github.com/koobiq/react-components/issues/580)) ([41d7266](https://github.com/koobiq/react-components/commit/41d726608f92c90ccd9d5ecdf34bbc50d0662345))
* **components:** align geometry and colors with Angular (#DS-5846) ([#545](https://github.com/koobiq/react-components/issues/545)) ([b519fb3](https://github.com/koobiq/react-components/commit/b519fb30a02c2d233c20beccba937f5bc165ce78)), closes [#DS-5846](https://github.com/koobiq/react-components/issues/DS-5846)
* **FileUpload:** add remove button tooltip (DS-5826) ([#566](https://github.com/koobiq/react-components/issues/566)) ([8d617ca](https://github.com/koobiq/react-components/commit/8d617ca78e04ea85fefcf8ca51b7380ff4e21b12))
* **InlineEdit:** prevent focus loss between editors ([#568](https://github.com/koobiq/react-components/issues/568)) ([383d82a](https://github.com/koobiq/react-components/commit/383d82ab366b3dba26d38849e33f54b19a8994f3))
* **SelectNext, TreeSelect, DropdownMenu:** reset controlled inputValue on close (DS-5576) ([#575](https://github.com/koobiq/react-components/issues/575)) ([2ea2fd8](https://github.com/koobiq/react-components/commit/2ea2fd87da9e3422b78f85506c382613ab5d0df1))
* **Tooltip, Popover:** align arrows for small triggers (DS-5401) ([#558](https://github.com/koobiq/react-components/issues/558)) ([5445110](https://github.com/koobiq/react-components/commit/5445110ad9b739859913f62eeed4ca11ad10a54b))
* **Tooltip, Popover:** use physical side offsets and arrow positioning in RTL (DS-5557) ([#578](https://github.com/koobiq/react-components/issues/578)) ([fdfcd77](https://github.com/koobiq/react-components/commit/fdfcd77f669c07dc685ab52e76af951a70ba0592))
* **Tooltip:** preserve offset={0} when arrow is hidden (DS-5558) ([#577](https://github.com/koobiq/react-components/issues/577)) ([68ca45f](https://github.com/koobiq/react-components/commit/68ca45ff61b144f7a25cb8a993c2b6a01ff1e336))

## [0.39.0](https://github.com/koobiq/react-components/compare/0.38.0...0.39.0) (2026-12-03)


### 🚀 Features

* add InlineEdit component (DS-5250) ([#543](https://github.com/koobiq/react-components/issues/543)) ([42de626](https://github.com/koobiq/react-components/commit/42de626241ae2396c19207aabe16f818884f5490))
* **components:** add `Splitter` component (DS-5255) ([#538](https://github.com/koobiq/react-components/issues/538)) ([4261ead](https://github.com/koobiq/react-components/commit/4261ead4fad9a38c0de67dd67c94264cd991669b))
* **components:** add SearchExpandable component (DS-5254) ([#533](https://github.com/koobiq/react-components/issues/533)) ([4a3bb50](https://github.com/koobiq/react-components/commit/4a3bb50d8a02631060e5b617cfe408863e7502b6))
* **components:** migrate to @koobiq/design-tokens v4 (#DS-5598) ([#510](https://github.com/koobiq/react-components/issues/510)) ([69a717a](https://github.com/koobiq/react-components/commit/69a717a9d5c2b34b02abe978fbcc28e8abf1da89)), closes [#DS-5598](https://github.com/koobiq/react-components/issues/DS-5598)
* **FormField:** use fg-contrast for field and group labels (DS-5258) ([1ed82d2](https://github.com/koobiq/react-components/commit/1ed82d2a0a46b09ee6ac2356272ef3773f2aa26e))


### 🐞 Bug Fixes

* **Breadcrumbs:** show overflow tooltip for collapsed items (DS-5849) ([#541](https://github.com/koobiq/react-components/issues/541)) ([fcd76c6](https://github.com/koobiq/react-components/commit/fcd76c6bb47b3b4eeca43ce8538727b21fab5876))
* **Button:** align horizontal paddings with design (DS-5844) ([#532](https://github.com/koobiq/react-components/issues/532)) ([2487f53](https://github.com/koobiq/react-components/commit/2487f53c933f7d544aa7a4274783cebbb82836da))
* **FormField:** keep addon icons as they are in readonly (DS-5763) ([#530](https://github.com/koobiq/react-components/issues/530)) ([9c45874](https://github.com/koobiq/react-components/commit/9c458747674fe8b6d6e4ad83bb8273596ca64597))
* **InputNumber, DatePicker, TimePicker:** tabular digits in fields with steppers (DS-5789) ([#540](https://github.com/koobiq/react-components/issues/540)) ([2da7ffa](https://github.com/koobiq/react-components/commit/2da7ffa701efd883b454c8d4923b9373606932d9))
* **Link, Markdown:** use text color for underlines (DS-5153) ([#544](https://github.com/koobiq/react-components/issues/544)) ([35969c9](https://github.com/koobiq/react-components/commit/35969c9988abf90135849817e99af5494536a9de))
* **Navbar:** restore SideNavbar and AppItem styles broken by CSS rule order (DS-5806) ([#531](https://github.com/koobiq/react-components/issues/531)) ([edf313b](https://github.com/koobiq/react-components/commit/edf313b1d6b1784811fb0fc02bdcaad110f4ccfa))
* **SelectNext, TreeSelect:** drop selected-option background in multi-select (DS-5862) ([#536](https://github.com/koobiq/react-components/issues/536)) ([36af3f5](https://github.com/koobiq/react-components/commit/36af3f5fee613f60c48c2a930963ed02c13d727c))
* **Table:** resizable columns render with zero width on the first frame (DS-5533) ([#527](https://github.com/koobiq/react-components/issues/527)) ([7046e79](https://github.com/koobiq/react-components/commit/7046e795aff663cbb9bad4b11756a217bf54b2b9))
* **Tabs:** first underlined tab focus outline is clipped (DS-5711) ([#519](https://github.com/koobiq/react-components/issues/519)) ([56d4f70](https://github.com/koobiq/react-components/commit/56d4f703912ec6041f2a5b1062741f6989a20dce))
* **TimeRange:** require an accessible name for `TimeRange.Field` (DS-5534) ([#528](https://github.com/koobiq/react-components/issues/528)) ([fc9f2b6](https://github.com/koobiq/react-components/commit/fc9f2b6dd57efe394c1f53abee9a7516d6569b07))

## [0.38.0](https://github.com/koobiq/react-components/compare/0.37.0...0.38.0) (2026-10-28)


### ⚠ BREAKING CHANGES

* **SelectNext, TreeSelect, TagInput, TagAutocomplete:** the clear button keeps disabled items and is hidden when
only disabled items are selected. Pass `clearPredicate={() => true}` to
restore the previous behavior.

### 🚀 Features

* **components:** add `FileTrigger` component (DS-5421) ([#482](https://github.com/koobiq/react-components/issues/482)) ([ea7e9ad](https://github.com/koobiq/react-components/commit/ea7e9ad96ef7352526ba0250621a44e05c6b889e))
* **components:** add DescriptionList component (DS-5248) ([#485](https://github.com/koobiq/react-components/issues/485)) ([e19af56](https://github.com/koobiq/react-components/commit/e19af5613448012ec60efaa1cba3a178c49261f7))
* **components:** add overflow tooltip to item text (DS-5341) ([#488](https://github.com/koobiq/react-components/issues/488)) ([4143afb](https://github.com/koobiq/react-components/commit/4143afb915a7e3cf275e1e679d7243a14264fa55))
* **components:** add TopNavbar and SideNavbar components (DS-5259) ([#487](https://github.com/koobiq/react-components/issues/487)) ([9bc8362](https://github.com/koobiq/react-components/commit/9bc8362f85ea53bb75f00ff64decf6628b8de1b6))
* **components:** customize native scrollbars (DS-4987) ([#492](https://github.com/koobiq/react-components/issues/492)) ([33d0ba5](https://github.com/koobiq/react-components/commit/33d0ba5d0747e5a3ffaba15265bb17a3f84e73d4))
* **core:** add DecimalFormatter utility and hook (DS-5801) ([#515](https://github.com/koobiq/react-components/issues/515)) ([4000b25](https://github.com/koobiq/react-components/commit/4000b25dfc45d9b2089ca20ba6749f4b5d265845))
* **Resizable:** support single-axis sizing (DS-5552) ([#483](https://github.com/koobiq/react-components/issues/483)) ([ae3f99a](https://github.com/koobiq/react-components/commit/ae3f99a66d296b82d5d1ff1e70bcf781b400bebf))
* **SelectNext, TreeSelect:** add `dependencies` prop (DS-5530) ([#475](https://github.com/koobiq/react-components/issues/475)) ([2b51a4a](https://github.com/koobiq/react-components/commit/2b51a4ac6f6441867fb6dcbed54fd8c03b6bf3fd))
* **Tag, TagGroup, TagList:** reuse the shared Tag component (DS-5278) ([#473](https://github.com/koobiq/react-components/issues/473)) ([ac7530c](https://github.com/koobiq/react-components/commit/ac7530c96a97ca63b010c338bf2e7c917713fdd0))
* **TreeSelect:** add renderTag prop (DS-5277) ([#472](https://github.com/koobiq/react-components/issues/472)) ([a6d5774](https://github.com/koobiq/react-components/commit/a6d5774e059c9fa6f1b51cb6d390ffbef570b5cd))


### 🐞 Bug Fixes

* **ClampedText, ClampedList:** add smooth expand and collapse animation (DS-5644) ([#513](https://github.com/koobiq/react-components/issues/513)) ([752df6a](https://github.com/koobiq/react-components/commit/752df6a234ae6a2b848c4579a57f875ef24641e5))
* **ContentPanel:** build resizing on Resizable (DS-5422) ([#486](https://github.com/koobiq/react-components/issues/486)) ([0a9072e](https://github.com/koobiq/react-components/commit/0a9072eea3d83d0736503ef7d82b726eb4461967))
* **FormField:** unify addon and action states in readonly and disabled (DS-5292) ([#481](https://github.com/koobiq/react-components/issues/481)) ([0e94424](https://github.com/koobiq/react-components/commit/0e944245482bcaddf3a8caf446a7e7c0e21aa3a1))
* **Popover, Modal, SidePanel:** unify the overlay z-index layer (DS-5504) ([#480](https://github.com/koobiq/react-components/issues/480)) ([664eb2f](https://github.com/koobiq/react-components/commit/664eb2faade79a8fff3f810a66e06e74387baabb))
* **SelectNext, TreeSelect, TagInput, TagAutocomplete:** keep disabled items on clear (DS-5487) ([#494](https://github.com/koobiq/react-components/issues/494)) ([a5cf41b](https://github.com/koobiq/react-components/commit/a5cf41ba641524d064bb8f69179be8780dba944d))
* **Tooltip:** align styles with design guidelines (DS-5340) ([#479](https://github.com/koobiq/react-components/issues/479)) ([d745456](https://github.com/koobiq/react-components/commit/d74545624e6104436c90126b000a9a8bd6fa3b1b))

## [0.37.0](https://github.com/koobiq/react-components/compare/0.36.0...0.37.0) (2026-09-07)


### 🚀 Features

* **components:** add `ClampedList` component (DS-5245) ([#461](https://github.com/koobiq/react-components/issues/461)) ([11b4f0d](https://github.com/koobiq/react-components/commit/11b4f0df090d5c96bf5a7ffe4e6b5175ba3df460))
* **components:** add `ClampedText` component (DS-5246) ([#458](https://github.com/koobiq/react-components/issues/458)) ([9598806](https://github.com/koobiq/react-components/commit/9598806153c2cc770207fc71ff201795f6369d4f))
* **components:** add `DropdownMenu` component (DS-5055) ([#457](https://github.com/koobiq/react-components/issues/457)) ([17f10bd](https://github.com/koobiq/react-components/commit/17f10bd3e60cf3c69f80afab44030cd986ea00f7))
* **components:** add `Highlight` component (DS-4815) ([#462](https://github.com/koobiq/react-components/issues/462)) ([f677de6](https://github.com/koobiq/react-components/commit/f677de67b33bdbf2f7642bdf843d1973fbf30998))
* **components:** add `SplitButton` (#DS-5241) ([#460](https://github.com/koobiq/react-components/issues/460)) ([94b5d46](https://github.com/koobiq/react-components/commit/94b5d46be45e40ea796f6f5e37eb0892f6592e4b)), closes [#DS-5241](https://github.com/koobiq/react-components/issues/DS-5241)
* **components:** add `TimeRange` component (#DS-5239) ([#464](https://github.com/koobiq/react-components/issues/464)) ([6fd657f](https://github.com/koobiq/react-components/commit/6fd657f293b2a5cd8d14b44a865fd6b5c3a09752)), closes [#DS-5239](https://github.com/koobiq/react-components/issues/DS-5239)
* **components:** added CodeBlock component (#DS-5224) ([#463](https://github.com/koobiq/react-components/issues/463)) ([632de05](https://github.com/koobiq/react-components/commit/632de0522d9b985f9b7f451c3c7a53adfb68343f)), closes [#DS-5224](https://github.com/koobiq/react-components/issues/DS-5224) [#DS-5224](https://github.com/koobiq/react-components/issues/DS-5224)


### 🐞 Bug Fixes

* **Link:** correct semantics with as="button" (DS-5436) ([#468](https://github.com/koobiq/react-components/issues/468)) ([45b1626](https://github.com/koobiq/react-components/commit/45b1626b5182e090ae4e5fffd1b1e83a94776b0e))
* **Tabs:** prevent tab list from shrinking in Safari (DS-5500) ([#470](https://github.com/koobiq/react-components/issues/470)) ([94d1abc](https://github.com/koobiq/react-components/commit/94d1abce086a5099bfd3cffcd574d8d682329d98))

## [0.36.0](https://github.com/koobiq/react-components/compare/0.35.1...0.36.0) (2026-08-10)


### 🚀 Features

* **components:** add `ButtonGroup` component (DS-5244) ([#436](https://github.com/koobiq/react-components/issues/436)) ([5d8e416](https://github.com/koobiq/react-components/commit/5d8e41685c4df5ee87e9fc69522bce4a394cfc6d))
* **components:** add `FileUpload` component (DS-5195) ([#420](https://github.com/koobiq/react-components/issues/420)) ([3381e96](https://github.com/koobiq/react-components/commit/3381e964155c509c5933d53776e997c854f1f12f))
* **components:** add `Resizable` component (DS-5253) ([#426](https://github.com/koobiq/react-components/issues/426)) ([a3ea25a](https://github.com/koobiq/react-components/commit/a3ea25a1fe77cf59e878db1d2ab0cdf98d53f61d))
* **components:** add `Sidebar` component (DS-5256) ([#421](https://github.com/koobiq/react-components/issues/421)) ([071934e](https://github.com/koobiq/react-components/commit/071934e9a18c654c6e89b49d7a4aecb4c1ca2de4))
* **components:** add `TopBar` component (DS-5242) ([#444](https://github.com/koobiq/react-components/issues/444)) ([001ed06](https://github.com/koobiq/react-components/commit/001ed06cd7bb8c97e47f6b35af6c6bff9059201d))
* **components:** added Markdown component (#DS-5225) ([#447](https://github.com/koobiq/react-components/issues/447)) ([43af5a8](https://github.com/koobiq/react-components/commit/43af5a8079c95dca7532303f5830fa345564494c)), closes [#DS-5225](https://github.com/koobiq/react-components/issues/DS-5225) [#DS-5225](https://github.com/koobiq/react-components/issues/DS-5225)
* **core:** add `useElementOverflow` hook (DS-5332) ([#419](https://github.com/koobiq/react-components/issues/419)) ([61949f6](https://github.com/koobiq/react-components/commit/61949f693d6ee2dd577db35680a619c4ce3d6c4f))
* **core:** add FileSizeFormatter utility and hook (DS-5343) ([#427](https://github.com/koobiq/react-components/issues/427)) ([6853984](https://github.com/koobiq/react-components/commit/6853984d70754f8af60c9745572f9944556cc4d3))
* **Flag:** add Flag component (#DS-1405) ([#417](https://github.com/koobiq/react-components/issues/417)) ([0e124ca](https://github.com/koobiq/react-components/commit/0e124ca2f177de7a0ac1de2a67333ebbbe7d01f7)), closes [#DS-1405](https://github.com/koobiq/react-components/issues/DS-1405)
* **icons:** update @koobiq/react-icons to 12.1.1 (DS-5417) ([#453](https://github.com/koobiq/react-components/issues/453)) ([94404bd](https://github.com/koobiq/react-components/commit/94404bd082b0f61e7c64a0df83b141e0d72dbe8a))
* **SelectNext:** add `isReadOnly` support (DS-5220) ([#415](https://github.com/koobiq/react-components/issues/415)) ([a8a33b0](https://github.com/koobiq/react-components/commit/a8a33b0f8d5273645c1c11f4dedc66e7740580ac))
* **SelectNext:** add `minOptionsThreshold` prop (DS-4707) ([#437](https://github.com/koobiq/react-components/issues/437)) ([2cb3b69](https://github.com/koobiq/react-components/commit/2cb3b697ca3f718de60b7b3aba84a2901d86459b))
* **Tabs:** add drag-to-scroll for horizontal tabs (DS-4765) ([#423](https://github.com/koobiq/react-components/issues/423)) ([ffa04b3](https://github.com/koobiq/react-components/commit/ffa04b3830134a97d771b18fc3b9b230b5c0c9ca))
* **Username:** add `Username` component (#DS-5240) ([#428](https://github.com/koobiq/react-components/issues/428)) ([d112224](https://github.com/koobiq/react-components/commit/d112224a51bd57d31ddd42e3980e90fd0f43af14)), closes [#DS-5240](https://github.com/koobiq/react-components/issues/DS-5240)


### 🐞 Bug Fixes

* **Button:** correct disabled border color in outline variants (DS-5384) ([#434](https://github.com/koobiq/react-components/issues/434)) ([2c8ce2d](https://github.com/koobiq/react-components/commit/2c8ce2daf2bb17330d8c5f3a12f369826f7d8bf6))
* **components:** correct Tooltip and Popover arrow alignment (DS-5146) ([#446](https://github.com/koobiq/react-components/issues/446)) ([dce74f7](https://github.com/koobiq/react-components/commit/dce74f7c5ba803eb44027281e42960fe4a3eeccc))
* **components:** export compound component props (DS-5287) ([#424](https://github.com/koobiq/react-components/issues/424)) ([ff5e736](https://github.com/koobiq/react-components/commit/ff5e736ea7d7de0c38cb8eafab78abf6143312ae))
* **Flag, Sidebar:** move CSS variable defaults to private variables (DS-5396) ([#451](https://github.com/koobiq/react-components/issues/451)) ([275dccb](https://github.com/koobiq/react-components/commit/275dccbb10e0639c814db3a39045076399f20a6b))
* **flex, FlexBox:** correct rowGap and colGap behavior (DS-5394) ([#443](https://github.com/koobiq/react-components/issues/443)) ([ca07268](https://github.com/koobiq/react-components/commit/ca07268f5022042489469efd2c809cf47180e132))
* **flex:** ensure utility styles override component styles (DS-5175) ([#438](https://github.com/koobiq/react-components/issues/438)) ([5726788](https://github.com/koobiq/react-components/commit/5726788187e51680d6f2b0ee55ac8f8a92156ea1))
* **spacing:** fix zero-value padding utility classes (DS-5389) ([#442](https://github.com/koobiq/react-components/issues/442)) ([fdfc45f](https://github.com/koobiq/react-components/commit/fdfc45f673925d430366e82e278a69a4ca1905c6))
* **Table:** rebuild collection when children change (DS-5260) ([#425](https://github.com/koobiq/react-components/issues/425)) ([9fa6eac](https://github.com/koobiq/react-components/commit/9fa6eac3370354f3656405d83a6757f77f44a2e3))
* **Textarea:** exclude isClearable from props type (DS-5291) ([#432](https://github.com/koobiq/react-components/issues/432)) ([a38d828](https://github.com/koobiq/react-components/commit/a38d828e5144be8c404296c44148f561c038ce4e))
* **Toast:** correct info status icon color (DS-5381) ([#430](https://github.com/koobiq/react-components/issues/430)) ([852498b](https://github.com/koobiq/react-components/commit/852498b2768e07a74419e2ecee3632d511d676b2))
* **ToastProvider:** dismiss stuck toasts in a background tab (DS-4709) ([#448](https://github.com/koobiq/react-components/issues/448)) ([0bd8392](https://github.com/koobiq/react-components/commit/0bd8392ad3171a562a0202e6a96f58b6433b96ae))
* **ToastProvider:** prevent document access during SSR (DS-5380) ([#431](https://github.com/koobiq/react-components/issues/431)) ([718703e](https://github.com/koobiq/react-components/commit/718703e1063b13b2489775f18104702a347814bd))
* **TreeSelect:** prevent clear-button slot error in Popover (DS-5393) ([#449](https://github.com/koobiq/react-components/issues/449)) ([6571a61](https://github.com/koobiq/react-components/commit/6571a61ab606b7fab10ef3780b67349ea30972b9))

## [0.35.1](https://github.com/koobiq/react-components/compare/0.35.0...0.35.1) (2026-07-14)


### 🐞 Bug Fixes

* **Navbar:** make nested selector compatible with Sass (DS-5329) ([#418](https://github.com/koobiq/react-components/issues/418)) ([99d99f0](https://github.com/koobiq/react-components/commit/99d99f0ea7bd600ec3e8eb4a4016271629c645bc))

## [0.35.0](https://github.com/koobiq/react-components/compare/0.34.1...0.35.0) (2026-07-10)


### 🚀 Features

* **components:** add `EmptyState` component (DS-4777) ([#400](https://github.com/koobiq/react-components/issues/400)) ([3cb8147](https://github.com/koobiq/react-components/commit/3cb8147052732508680e52d24c184c7f0a896337))
* **components:** add `TagAutocomplete` (DS-5069) ([#376](https://github.com/koobiq/react-components/issues/376)) ([f329d98](https://github.com/koobiq/react-components/commit/f329d98b07a9f4a6921a90f46bb20ff4269608c9))
* **components:** add `TreeSelect` component (DS-4835) ([#396](https://github.com/koobiq/react-components/issues/396)) ([35674f9](https://github.com/koobiq/react-components/commit/35674f99090cbd70353ec6fe2aaab4464d376456))
* **components:** update @koobiq/react-icons to v12 (package moved to koobiq/icons repo) (DS-5178) ([#388](https://github.com/koobiq/react-components/issues/388)) ([f60599a](https://github.com/koobiq/react-components/commit/f60599a4a94cb8f7d8f623bda036d418e5c4dbfe))
* **components:** use secondary contrast color for form field labels (DS-5139) ([#387](https://github.com/koobiq/react-components/issues/387)) ([74b82c8](https://github.com/koobiq/react-components/commit/74b82c87b5936f84667408b8d6f08460e1d7350b))
* **SelectNext:** add `renderTag` prop (DS-5070) ([#409](https://github.com/koobiq/react-components/issues/409)) ([71fb902](https://github.com/koobiq/react-components/commit/71fb9022244eee48bd35c3309bceaa35d393685d))
* **Table:** add data attributes to sort icon wrapper (DS-5214) ([#411](https://github.com/koobiq/react-components/issues/411)) ([1965380](https://github.com/koobiq/react-components/commit/196538026833fef15b8e80bee44d5aa7fcc42ea4))
* **Tabs:** support editable tabs — add and remove tabs (DS-5230) ([#406](https://github.com/koobiq/react-components/issues/406)) ([e326c39](https://github.com/koobiq/react-components/commit/e326c397e9147aa9674a3119b9b8b37da990db92))
* **TagList:** support Shift range selection (DS-5148) ([#410](https://github.com/koobiq/react-components/issues/410)) ([278e076](https://github.com/koobiq/react-components/commit/278e076af3a1b508b255fc8da43a01c0526e4ddb))
* **Toggle:** add `isLoading` prop (DS-5193) ([#398](https://github.com/koobiq/react-components/issues/398)) ([658b20f](https://github.com/koobiq/react-components/commit/658b20fe76298678f626515745f964dec7d5c80b))
* **Tree:** add `Tree.ItemContentText`, `Tree.ItemContentAddon`, and item alignment (DS-5222) ([#412](https://github.com/koobiq/react-components/issues/412)) ([dd872b8](https://github.com/koobiq/react-components/commit/dd872b80ab8611c24e5f475adcec54cce4f681f8))
* update browser target to Baseline Widely Available (DS-5049) ([#399](https://github.com/koobiq/react-components/issues/399)) ([ce47a0e](https://github.com/koobiq/react-components/commit/ce47a0e4305cbaffd90078188e64c1e0dd6f61d2))


### 🐞 Bug Fixes

* **components:** remove fixed minimum height for dropdown-footer (DS-5226) ([#401](https://github.com/koobiq/react-components/issues/401)) ([050441c](https://github.com/koobiq/react-components/commit/050441cd327644c143dddcca901d885a153a8527))
* **SelectNext:** reset search-input on dropdown close (DS-5217) ([#414](https://github.com/koobiq/react-components/issues/414)) ([72f124f](https://github.com/koobiq/react-components/commit/72f124fc86045af5d30eecd08a0716f3c9355127))
* **Toggle:** add support for press event types (onPress, onClick) (DS-5223) ([#397](https://github.com/koobiq/react-components/issues/397)) ([7d9b1ed](https://github.com/koobiq/react-components/commit/7d9b1edbf76ca32de2b63a837e0616bf9e7c6e87))

## [0.34.1](https://github.com/koobiq/react-components/compare/0.34.0...0.34.1) (2026-06-09)


### 🐞 Bug Fixes

* **ActionsPanel:** correct styling of internal subcomponents (divider, badge, buttons) (DS-5174) ([#385](https://github.com/koobiq/react-components/issues/385)) ([9a36d4b](https://github.com/koobiq/react-components/commit/9a36d4b7c2b49b42c48cb21d6a7ab1fdb7f655f0))
* **ActionsPanel:** fix selected counter position (DS-5126) ([#382](https://github.com/koobiq/react-components/issues/382)) ([370023e](https://github.com/koobiq/react-components/commit/370023eed68af61ef05b636c305c6399b27916ca))
* **components:** stabilize nested component styles against CSS order (DS-5179) ([#386](https://github.com/koobiq/react-components/issues/386)) ([cdd57e8](https://github.com/koobiq/react-components/commit/cdd57e8698da0b4ed16e4192b8ea85be64d25d35))
* **flex:** replace invalid 5l gap size with 5xl (DS-5171) ([#383](https://github.com/koobiq/react-components/issues/383)) ([ec9e6d5](https://github.com/koobiq/react-components/commit/ec9e6d55cf157330985d1ffd93103de7204573e6))

## [0.34.0](https://github.com/koobiq/react-components/compare/0.33.0...0.34.0) (2026-05-29)


### 🚀 Features

* **FormFieldControlGroup:** add children render function for focus props (DS-5134) ([#375](https://github.com/koobiq/react-components/issues/375)) ([e07ee30](https://github.com/koobiq/react-components/commit/e07ee30ce1dfe62b357923d1cf13251e8aa31009))


### 🐞 Bug Fixes

* **FormField:** fix clear icon position (DS-5131) ([#374](https://github.com/koobiq/react-components/issues/374)) ([c273f82](https://github.com/koobiq/react-components/commit/c273f822db174be27962c30da6ec4e9efe41f365))
* **Tooltip:** default arrowBoundaryOffset to 16 (DS-5145) ([#378](https://github.com/koobiq/react-components/issues/378)) ([a6c5cc7](https://github.com/koobiq/react-components/commit/a6c5cc7ca018bd54f2c6fc7eddc595a2693779ec))

## [0.33.0](https://github.com/koobiq/react-components/compare/0.32.0...0.33.0) (2026-05-13)


### 🚀 Features

* **components:** add `IconItem` (DS-5072) ([#336](https://github.com/koobiq/react-components/issues/336)) ([d8183a5](https://github.com/koobiq/react-components/commit/d8183a57b6670da935b69fd790a61f1cf5145232))


### 🐞 Bug Fixes

* **IconItem:** correct icon colors (DS-5089) ([#338](https://github.com/koobiq/react-components/issues/338)) ([bdc495b](https://github.com/koobiq/react-components/commit/bdc495b649a31c1d96abb2e5598beacc4929b06a))

## [0.32.0](https://github.com/koobiq/react-components/compare/0.31.0...0.32.0) (2026-05-08)


### 🚀 Features

* **List, Autocomplete, Menu, SelectNext:** add `ItemAddon` and item alignment (DS-4775) ([#332](https://github.com/koobiq/react-components/issues/332)) ([c6b24a0](https://github.com/koobiq/react-components/commit/c6b24a0145c7eb02c62dc505dcd376d50e4bb784))
* **Tooltip:** hide arrow by default (DS-4736) ([#322](https://github.com/koobiq/react-components/issues/322)) ([bac1374](https://github.com/koobiq/react-components/commit/bac1374288356373c3eeb0fedbd437c80084b7de))

## [0.31.0](https://github.com/koobiq/react-components/compare/0.30.1...0.31.0) (2026-05-04)


### 🚀 Features

* **Autocomplete, Menu, SelectNext:** add dropdown footer support (DS-4955) ([#321](https://github.com/koobiq/react-components/issues/321)) ([25fd3da](https://github.com/koobiq/react-components/commit/25fd3da7a7decef2ca5d8e22e180fcbd2064025d))
* **icons:** add `IconListCircleXmark16` and `IconListCircleXmark24` icons (DS-5056) ([#328](https://github.com/koobiq/react-components/issues/328)) ([8cc6826](https://github.com/koobiq/react-components/commit/8cc68267db084b63c9b39546025dbcbba3b6ae2e))
* **Tab:** add `startAddon`, `endAddon` and `onlyIcon` props (DS-5034) ([#316](https://github.com/koobiq/react-components/issues/316)) ([32223fa](https://github.com/koobiq/react-components/commit/32223fa83fc7d9deebffae3af8c061307b9cc0aa))
* **Tabs:** redesign underlined tabs (DS-4762) ([#318](https://github.com/koobiq/react-components/issues/318)) ([7a3d585](https://github.com/koobiq/react-components/commit/7a3d585987081ad4bf3b13c3b5d8c39f808a3b93))
* **Toggle:** improve component styles (DS-4998) ([#314](https://github.com/koobiq/react-components/issues/314)) ([171f305](https://github.com/koobiq/react-components/commit/171f3050003e7b0a2ecd3de351cbe574741dbd22))


### 🐞 Bug Fixes

* **components:** use default cursor for disabled states (DS-5042) ([#320](https://github.com/koobiq/react-components/issues/320)) ([15d703b](https://github.com/koobiq/react-components/commit/15d703b133293c4725d039065be611f5233dd3b5))
* **Tab:** correct `onlyIcon` tab height (DS-5036) ([#317](https://github.com/koobiq/react-components/issues/317)) ([79dd67b](https://github.com/koobiq/react-components/commit/79dd67bc853e80f8f0db7d1a2878df0cc0071b9d))
* **Tabs:** improve styles structure and tab layout (DS-4999) ([#315](https://github.com/koobiq/react-components/issues/315)) ([018f98f](https://github.com/koobiq/react-components/commit/018f98fc6bd0028fc10c7198380d9d099dd4e110))
* **Tabs:** scroll focused tab into view (DS-4997) ([#313](https://github.com/koobiq/react-components/issues/313)) ([1695b84](https://github.com/koobiq/react-components/commit/1695b845feb815e7c331b360fe57ac41aa108f73))

## [0.30.1](https://github.com/koobiq/react-components/compare/0.30.0...0.30.1) (2026-04-24)


### 🐞 Bug Fixes

* **components:** resolve `@internationalized/date` type mismatches in date inputs (DS-5029) ([#311](https://github.com/koobiq/react-components/issues/311)) ([b6eb34c](https://github.com/koobiq/react-components/commit/b6eb34c1bd1473f32bd9ccd90692d6651cc8682a))
* **Navbar:** add React 18 support for `Navbar` context (DS-5027) ([#310](https://github.com/koobiq/react-components/issues/310)) ([3bc64fd](https://github.com/koobiq/react-components/commit/3bc64fd191dd8121fac448f8fda72ec8ab64bab4))
* **Typography:** remove `Text` dependency to prevent composition crashes (DS-5030) ([#312](https://github.com/koobiq/react-components/issues/312)) ([cade5c3](https://github.com/koobiq/react-components/commit/cade5c331a60e94b3c93aece6703b7fed48a897b))

## [0.30.0](https://github.com/koobiq/react-components/compare/0.29.0...0.30.0) (2026-04-17)


### 🚀 Features

* **components:** support new color palette (DS-4927) ([#304](https://github.com/koobiq/react-components/issues/304)) ([db9b5ab](https://github.com/koobiq/react-components/commit/db9b5ab9c8621161771431b28b83960ca5bc57e1))
* **Tree:** add custom children support to `TreeLoadMoreItem` component ([#303](https://github.com/koobiq/react-components/issues/303)) ([a590ddb](https://github.com/koobiq/react-components/commit/a590ddbe4259d700aed9d521a081c35da3ff8c8d))


### 🐞 Bug Fixes

* **DateInput:** use ISO date format for English locale (DS-4928) ([#305](https://github.com/koobiq/react-components/issues/305)) ([ba1303d](https://github.com/koobiq/react-components/commit/ba1303dcc93075e0544cb68a4aec0b0f39226720))
* **DatePicker:** prevent crash when reselecting current month or year (DS-4951) ([#306](https://github.com/koobiq/react-components/issues/306)) ([cd61c99](https://github.com/koobiq/react-components/commit/cd61c991ae0ac0a386666bb221d8fa4f512720da))

## [0.29.0](https://github.com/koobiq/react-components/compare/0.28.0...0.29.0) (2026-03-27)


### 🚀 Features

* **icons:** add `IconClipboardCheck16`, `IconClipboardCheck24`, `IconCloudHalf16` and `IconCloudHalf24` icons (DS-4780) ([#286](https://github.com/koobiq/react-components/issues/286)) ([0be5a11](https://github.com/koobiq/react-components/commit/0be5a112ebe7357b897afa9db2b57d7f0c44090b))
* **icons:** add IconArrowUpToBracket16 and IconArrowUpToBracket24 (DS-4831) ([#288](https://github.com/koobiq/react-components/issues/288)) ([d966add](https://github.com/koobiq/react-components/commit/d966addac29ee25fb88d62af3845a09f7f480451))


### 🐞 Bug Fixes

* pin react-aria dependencies (DS-4830) ([#289](https://github.com/koobiq/react-components/issues/289)) ([9a3ca79](https://github.com/koobiq/react-components/commit/9a3ca79694b9e027f1ea40ac0b4f6a9ae7c08bb7))
* **Table:** avoid hydration mismatch in select-all header cell (DS-4829) ([#294](https://github.com/koobiq/react-components/issues/294)) ([fb2625a](https://github.com/koobiq/react-components/commit/fb2625a751b67226124833a70c24e15b5c9d6a51))

## [0.28.0](https://github.com/koobiq/react-components/compare/0.27.1...0.28.0) (2026-03-10)


### 🚀 Features

* **Button:** enable RouterProvider navigation for link buttons (DS-4659) ([#281](https://github.com/koobiq/react-components/issues/281)) ([3a09bee](https://github.com/koobiq/react-components/commit/3a09bee24039f4bb5de0374f771ac0512baf023e))
* **components:** add `Tree` component (DS-4661) ([#280](https://github.com/koobiq/react-components/issues/280)) ([a497fae](https://github.com/koobiq/react-components/commit/a497fae86f8a94b45206f8bd9e66d3e77fb0974a))
* **DatePicker:** add `triggerButton` slot (DS-4767) ([#285](https://github.com/koobiq/react-components/issues/285)) ([24a77fb](https://github.com/koobiq/react-components/commit/24a77fb5816bab9be21bc346d21088bb9bce6ad4))
* **Table:** add `hideSelectAll` prop (DS-4773) ([#284](https://github.com/koobiq/react-components/issues/284)) ([64b0723](https://github.com/koobiq/react-components/commit/64b072389a7bd86311ef214e38b4203e27cef978))
* **Table:** allow custom hover icon for unsorted sortable columns (DS-4323) ([#283](https://github.com/koobiq/react-components/issues/283)) ([c85e0bf](https://github.com/koobiq/react-components/commit/c85e0bff90ed761caceb3647c902032f5bc3b787))

## [0.27.1](https://github.com/koobiq/react-components/compare/0.27.0...0.27.1) (2026-02-26)


### 🐞 Bug Fixes

* **Select, Autocomplete, SearchInput:** prevent Invalid slot "clear-button" error in modals (DS-4752) ([#279](https://github.com/koobiq/react-components/issues/279)) ([3ae4a45](https://github.com/koobiq/react-components/commit/3ae4a45f60c9448c31388c6f55d7b53537cb295b))

## [0.27.0](https://github.com/koobiq/react-components/compare/0.26.0...0.27.0) (2026-02-25)


### 🚀 Features

* update deps ([f9b1bfb](https://github.com/koobiq/react-components/commit/f9b1bfb1ef62a9e70cafbd4a2510917c45acaae9))

## [0.26.0](https://github.com/koobiq/react-components/compare/0.25.0...0.26.0) (2026-02-20)


### 🚀 Features

* **Breadcrumbs:** add i18n for "More" button (DS-4720) ([#273](https://github.com/koobiq/react-components/issues/273)) ([aea5463](https://github.com/koobiq/react-components/commit/aea54637e32693a3dffb405c6c65a7d19450a0a4))
* **components:** add `ActionsPanel` component (DS-4664) ([#275](https://github.com/koobiq/react-components/issues/275)) ([021981a](https://github.com/koobiq/react-components/commit/021981a4568b44e2ae37879b7e08ba51c8590c53))
* **Divider:** define CSS vars for base styling (DS-4719) ([#272](https://github.com/koobiq/react-components/issues/272)) ([535bb76](https://github.com/koobiq/react-components/commit/535bb7679cf645bfa2d95c31b3f6315e51b792ec))


### 🐞 Bug Fixes

* **Button:** resolve incompatible prop types (DS-4734) ([#276](https://github.com/koobiq/react-components/issues/276)) ([cab34a5](https://github.com/koobiq/react-components/commit/cab34a5704a9b1e05e9ff55a759f69c7c62b7b6a))

## [0.25.0](https://github.com/koobiq/react-components/compare/0.24.0...0.25.0) (2026-02-16)


### 🚀 Features

* **components:** add new `SelectNext` with option search support (DS-4049) ([#269](https://github.com/koobiq/react-components/issues/269)) ([216dd49](https://github.com/koobiq/react-components/commit/216dd49c747f40c454343d757f2cf800e4a27ef3))
* **Divider:** support `--kbq-divider-color` ([ed97a43](https://github.com/koobiq/react-components/commit/ed97a4399272fa86ebb4babc20b5a076a32bf483))


### 🐞 Bug Fixes

* **Navbar:** fix style issues, add isActive prop for Navbar.Item ([#270](https://github.com/koobiq/react-components/issues/270)) ([5a0a799](https://github.com/koobiq/react-components/commit/5a0a799dfcc792d5ff622ff3b3d78ca5354f76fa))
* **SelectNext:** improve layout and add placeholder ([#271](https://github.com/koobiq/react-components/issues/271)) ([298bb2f](https://github.com/koobiq/react-components/commit/298bb2f56529ebb46f038cc50986dfb00e572df2))

## [0.24.0](https://github.com/koobiq/react-components/compare/0.23.0...0.24.0) (2026-02-11)


### 🚀 Features

* **Navbar:** add draft component (DS-4389) ([#264](https://github.com/koobiq/react-components/issues/264)) ([97f5bd6](https://github.com/koobiq/react-components/commit/97f5bd60ef3870f161bf42d632b313a9540655ce))

## [0.23.0](https://github.com/koobiq/react-components/compare/0.22.0...0.23.0) (2026-02-10)


### 🚀 Features

* **components:** add `ContentPanel` component (DS-4597) ([#260](https://github.com/koobiq/react-components/issues/260)) ([e0d2c3a](https://github.com/koobiq/react-components/commit/e0d2c3a5683b695be94db4384ec037d836687c22))
* **DatePicker:** extend `slotProps` for customization (DS-4689) ([#267](https://github.com/koobiq/react-components/issues/267)) ([b8733de](https://github.com/koobiq/react-components/commit/b8733de161657a435dbac6b40cadbea82d390d55))
* **Select:** use "+N" more counter in multi-select ([#265](https://github.com/koobiq/react-components/issues/265)) (DS-4105) ([51b006e](https://github.com/koobiq/react-components/commit/51b006ea647ec66262b1c7bb5382be0c74618d59))


### 🐞 Bug Fixes

* **components:** show error before caption in form fields (DS-4658) ([#266](https://github.com/koobiq/react-components/issues/266)) ([2e2faad](https://github.com/koobiq/react-components/commit/2e2faad3465e1bd8bb160d4003b9440df7b1a04d))
* **primitives:** add support for native mouse and pointer event handlers for Link (DS-4672) ([#263](https://github.com/koobiq/react-components/issues/263)) ([94016b0](https://github.com/koobiq/react-components/commit/94016b081c0893deb12c31069e55848cb2e0c4ba))
* **Table/TableHeader:** avoid non-boolean values in `data-allows-resizing` ([682fc65](https://github.com/koobiq/react-components/commit/682fc65925dde93ffe7c162c1e08dd62abb54ff3))

## [0.22.0](https://github.com/koobiq/react-components/compare/0.21.1...0.22.0) (2026-01-16)


### 🚀 Features

* **components:** add `Accordion` component (DS-4388) ([#251](https://github.com/koobiq/react-components/issues/251)) ([e3d841b](https://github.com/koobiq/react-components/commit/e3d841bb3e1c7820bfcc21fbfab3610723b66e53))

## [0.21.1](https://github.com/koobiq/react-components/compare/0.21.0...0.21.1) (2026-01-14)


### 🐞 Bug Fixes

* fix slot-related errors in several components ([#250](https://github.com/koobiq/react-components/issues/250)) ([eb3f00b](https://github.com/koobiq/react-components/commit/eb3f00b4b6b2092cb9be83373c0b40c95c703ad2))

## [0.21.0](https://github.com/koobiq/react-components/compare/0.20.0...0.21.0) (2026-01-13)


### 🚀 Features

* **primitives:** introduce experimental `Button` and `Link` primitives (DS-4555) ([#240](https://github.com/koobiq/react-components/issues/240)) ([c42c40a](https://github.com/koobiq/react-components/commit/c42c40aa49031bda9ac2caa9a42ffa4b322f1108))

## [0.20.0](https://github.com/koobiq/react-components/compare/0.19.0...0.20.0) (2025-12-29)


### 🚀 Features

* **components:** add `Breadcrumbs` component (DS-4379) ([#233](https://github.com/koobiq/react-components/issues/233)) ([1dcc847](https://github.com/koobiq/react-components/commit/1dcc8478c29e94b2ddc83e0c6160b285f35801aa))
* **components:** bump `@koobiq/design-tokens` from 3.14.0 to 3.15.0 (DS-4554) ([c69e842](https://github.com/koobiq/react-components/commit/c69e842d9c6c5880668c1347ee2e227340fb5449))
* **components:** unify clear button in form fields (add animation, prevent layout shift) (DS-4582) ([#236](https://github.com/koobiq/react-components/issues/236)) ([8f86768](https://github.com/koobiq/react-components/commit/8f86768b744df2818dc37dc6d4d3e0851f5adcd1))
* **icons:** add `IconGrafana16`, `IconGrafana24`, `IconPlugSlash16`,`IconPlugSlash24` icons ([#239](https://github.com/koobiq/react-components/issues/239)) (DS-4586) ([cb9077c](https://github.com/koobiq/react-components/commit/cb9077cd873cf515b8eb287ff2c64ce0d7c3dc9e))
* **Input:** add clear button when `isClearable` is enabled (DS-4024) ([#237](https://github.com/koobiq/react-components/issues/237)) ([e586c43](https://github.com/koobiq/react-components/commit/e586c43bcdb82285cacef090c9872c0a9c7fd863))
* **primitives:** prioritize component props over context props in `useSlottedContext` ([0e25fdd](https://github.com/koobiq/react-components/commit/0e25fdd69fffc36f65a191ddb71866f1424cd3ab))


### 🐞 Bug Fixes

* **FormFieldClearButton:** prevent keyboard focus on hidden clear button ([20af1ef](https://github.com/koobiq/react-components/commit/20af1ef5a9c737932a17d1b5f035338d50fe8552))
* **icons:** add `xmlns` attribute to svg sources (DS-4548) ([#229](https://github.com/koobiq/react-components/issues/229)) ([3eb4b86](https://github.com/koobiq/react-components/commit/3eb4b865720bcf6d459b8bec7702dba011d27164))
* **Modal, SidePanel, Popover:** avoid passing id to React.Fragment ([#238](https://github.com/koobiq/react-components/issues/238)) (DS-4585) ([625c65b](https://github.com/koobiq/react-components/commit/625c65b8badec5743177c19e8f5ae4c548675775))
* **Select:** hide collapsed tags from screen readers (aria-hidden) ([#234](https://github.com/koobiq/react-components/issues/234)) (DS-4576) ([c50d9c0](https://github.com/koobiq/react-components/commit/c50d9c0f235bc9ca2233dba34f3231135e35c260))
* **ToastProvider:** improve toast keyboard navigation (DS-4549) ([01d896b](https://github.com/koobiq/react-components/commit/01d896bfa91f01c95aa218f48f7848fec6e08473))
* **Tooltip:** fix typing for style attribute ([#235](https://github.com/koobiq/react-components/issues/235)) (DS-4577) ([113f280](https://github.com/koobiq/react-components/commit/113f28078b07c7dff9590d6f839e5cf2bb183662))

## [0.19.0](https://github.com/koobiq/react-components/compare/0.18.1...0.19.0) (2025-12-12)


### 🚀 Features

* **components:** add `ToastProvider` component (DS-4381) ([0f79371](https://github.com/koobiq/react-components/commit/0f793718d6486b7a0250601dbf6cbb88de788a07))

## [0.18.1](https://github.com/koobiq/react-components/compare/0.18.0...0.18.1) (2025-12-02)


### 🐞 Bug Fixes

* **primitives:** add support for native mouse and pointer event handlers for `Button` (DS-4508) ([2a5ab2f](https://github.com/koobiq/react-components/commit/2a5ab2f38bd7dffdf3066c3a632946bea4b3154c))
* **Tooltip:** enable control render-props by forwarding to `Button` and `IconButton` (DS-4324) ([bf7cfce](https://github.com/koobiq/react-components/commit/bf7cfcee4172672754428dac185e71536071ae5a))

## [0.18.0](https://github.com/koobiq/react-components/compare/0.17.0...0.18.0) (2025-11-28)


### 🚀 Features

* add `Autocomplete` component (DS-4347) ([0c96fc1](https://github.com/koobiq/react-components/commit/0c96fc14645bf731e92bb6dcbe7e75614f8b5904))
* **Autocomplete:** derive `validationBehavior` from `Form` context (DS-4472) ([54f1a6e](https://github.com/koobiq/react-components/commit/54f1a6ee79780fc0c7be6b102a365bd08002fe38))
* **components:** add `CheckboxGroup` component (DS-3266) ([64d49b7](https://github.com/koobiq/react-components/commit/64d49b712991b84b78ead31c270b217a014e6115))
* **core:** add `useCopyToClipboard` hook (DS-4386) ([1f6aaca](https://github.com/koobiq/react-components/commit/1f6aaca7f1b8e50237443a1cb4b5c7261a2493f1))
* **icons:** normalize manifest metadata and update README.md (DS-4385) ([5900f20](https://github.com/koobiq/react-components/commit/5900f20edc27c4ea321b3eab0af51f294ac26cdf))
* **icons:** rename icons (DS-4365) ([35ec149](https://github.com/koobiq/react-components/commit/35ec1491b6f3fa98b7cf7dc41be223354d76ddc2))
* **icons:** rename icons (DS-4457) ([a6231f2](https://github.com/koobiq/react-components/commit/a6231f2d3ba7baa55c7650f7729357219fd3a10d))
* **List, Select:** add `loadingText` prop (DS-4424) ([ca9fe70](https://github.com/koobiq/react-components/commit/ca9fe706adeb6822ecc1a29f8dc0c930c9d3b122))
* **List, Select:** auto-trigger `onLoadMore` until scroll appears (infinite scroll pagination) (DS-4431) ([b49b9d7](https://github.com/koobiq/react-components/commit/b49b9d794dffd50758b38500dcb5dc40e7a354a8))
* **List:** add ability to hide the list when no items are available (noItemsText=null) (DS-4421) ([be09d77](https://github.com/koobiq/react-components/commit/be09d7747f9e3e61f2f8f275f8bc4d0649c31af4))
* **List:** add load-more and no-items-text support (DS-4370) ([b482500](https://github.com/koobiq/react-components/commit/b482500c15afeac425cab0533f22c732404dead3))
* **ProgressBar:** replace deprecated `variant` prop with `isIndeterminate` (DS-4467) ([5667796](https://github.com/koobiq/react-components/commit/5667796abe1a46e083d197ae763fb4258ae31c95))
* **ProgressSpinner:** replace deprecated `variant` prop with `isIndeterminate` (DS-4468) ([cce4495](https://github.com/koobiq/react-components/commit/cce449520bb87f7c28ecd10f7cf8ee7dc49d52a7))


### 🐞 Bug Fixes

* **Button:** add `--button-label-padding` css-var for label (DS-4423) ([b1f4609](https://github.com/koobiq/react-components/commit/b1f460943874f389b75f8fa6abe5517b8cac1ad2))
* **Button:** replace padding-inline with padding for label spacing ([20dbeea](https://github.com/koobiq/react-components/commit/20dbeeaade15e430f477e07804b924294288b6f0))
* **Modal:** add missing `style` attribute to component typings (DS-4422) ([7301e3b](https://github.com/koobiq/react-components/commit/7301e3b546e5eefe78df1b3743dd44a94ea570a0))
* **Radio:** implement correct read-only behavior (DS-4470) ([5890fff](https://github.com/koobiq/react-components/commit/5890fff8ddf860fb6503cebacc2b949c1c6a40a5))
* **Toggle:** implement correct read-only behavior (DS-4471) ([439535f](https://github.com/koobiq/react-components/commit/439535f99bbcd0319a6d0fcc6d2a73bf36a0ffdc))

## [0.17.0](https://github.com/koobiq/react-components/compare/0.16.0...0.17.0) (2025-11-12)


### 🚀 Features

* **components:** add `Tabs` component (DS-4241) ([70b2abb](https://github.com/koobiq/react-components/commit/70b2abbd7c079018adf49f8417ca35cb352bc716))


### 🐞 Bug Fixes

* add missing LICENSE files to all packages (DS-4339) ([778911f](https://github.com/koobiq/react-components/commit/778911f82be731f1238f0e6a8ec77e474234369c))

## [0.16.0](https://github.com/koobiq/react-components/compare/0.15.1...0.16.0) (2025-10-29)

### ⚠ BREAKING CHANGES

- **icons:** remove `componentName` in manifest.json. Use `name` instead.

### 🚀 Features

- **icons:** add new icons, extend `manifest.json` (DS-4318) ([665b45d](https://github.com/koobiq/react-components/commit/665b45d845e97e8a809bcbd3713c43efa8d597e2))

## [0.15.1](https://github.com/koobiq/react-components/compare/0.15.0...0.15.1) (2025-10-24)

### 🐞 Bug Fixes

- **Select:** avoid observer re-creation on each `onLoadMore` change ([23a712e](https://github.com/koobiq/react-components/commit/23a712ebb521b5abf4911a25c1c76d4790fbd461))

## [0.15.0](https://github.com/koobiq/react-components/compare/0.14.1...0.15.0) (2025-10-23)

### 🚀 Features

- **Select:** support async loading with progress indicator and infinite scroll (`isLoading`, `onLoadMore`) (DS-4273) ([d1d5397](https://github.com/koobiq/react-components/commit/d1d5397edd220175db85748762ddf82b0de1811a))

### 🐞 Bug Fixes

- **Select:** include 'use client' directive ([cac96ce](https://github.com/koobiq/react-components/commit/cac96ce6a93c751919c47c14364e9f28a04df3f8))

## [0.14.1](https://github.com/koobiq/react-components/compare/0.14.0...0.14.1) (2025-10-17)

### 🐞 Bug Fixes

- **Button:** correct `--button-boder-width` to `--button-border-width` ([554aaf2](https://github.com/koobiq/react-components/commit/554aaf246e9b605777405ff36bc81b10cfa54389))
- **Select:** limit dropdown height and set minimum width ([77236bc](https://github.com/koobiq/react-components/commit/77236bc11bfcdae94d35974c3a2fcdf131ae6d88))

## [0.14.0](https://github.com/koobiq/react-components/compare/0.13.1...0.14.0) (2025-10-14)

### 🚀 Features

- **Table:** support resizable columns (DS-4229) ([360471e](https://github.com/koobiq/react-components/commit/360471e99f9cbaa92e5ba8190db299afa4c77fd7))

### 🐞 Bug Fixes

- **List.Item:** forward `data-testid` prop to root element ([b884cd2](https://github.com/koobiq/react-components/commit/b884cd227f6c2915d4ab5cbb0d34fe393ad62a98))
- **Table,List:** fix client-side routing via Provider ([f5a38cb](https://github.com/koobiq/react-components/commit/f5a38cbfcc3be2ee11fc2c86ffd7d63cbe538cc4))
- **Table.Cell:** forward `data-testid` prop to root element ([63c89fa](https://github.com/koobiq/react-components/commit/63c89faee7d684d0148710c48d4bf64577e57183))
- **Table.Row:** forward `data-testid` prop to root element ([c34f03e](https://github.com/koobiq/react-components/commit/c34f03e9c3746f29398ae42023806fac7efa646b))

## [0.13.1](https://github.com/koobiq/react-components/compare/0.13.0...0.13.1) (2025-10-09)

### 🐞 Bug Fixes

- **Table:** fix broken horizontal align prop for `Table.Cell` (DS-4256) ([815cca4](https://github.com/koobiq/react-components/commit/815cca40a338c1b3c63390f9a170a8f32b2d908e))

## [0.13.0](https://github.com/koobiq/react-components/compare/0.12.0...0.13.0) (2025-10-08)

### 🚀 Features

- **components:** export `useAsyncList` hook from library ([de16cdd](https://github.com/koobiq/react-components/commit/de16cdd46f2eef1a1a420ec47592e0c5aac42c3a))
- **icons:** update icon set ([4fda3df](https://github.com/koobiq/react-components/commit/4fda3dff549d64ccdfbd3785daf9d80b88d34486))
- **Table:** add row sorting support (DS-4228) ([9bf69d6](https://github.com/koobiq/react-components/commit/9bf69d61f8655388a193b0784be578c226ae9422))
- **Table:** enable slotProps on `Table.Header` and `Table.Body` (DS-4252) ([353e76e](https://github.com/koobiq/react-components/commit/353e76e7011c5f53413a4400ec76f239e852141f))

## [0.12.0](https://github.com/koobiq/react-components/compare/0.11.1...0.12.0) (2025-10-02)

### 🚀 Features

- **Container:** add `placement`, deprecate `position` ([d71360f](https://github.com/koobiq/react-components/commit/d71360f1788f018f4a560be67c4287a53170de68))
- **Form:** add visual layout options and subcomponents (DS-4213) ([f5f3e87](https://github.com/koobiq/react-components/commit/f5f3e87634a81d0eaae100064e321488eae4d5e9))
- **FormField:** remove manual padding calc for addons in Input, Textarea, Select, etc. (DS-4215) ([7abd63d](https://github.com/koobiq/react-components/commit/7abd63d3900ac86970d34872b671dbf33925d110))

### 🐞 Bug Fixes

- **Button:** prevent [object Object] in `data-onlyicon` attribute ([b617237](https://github.com/koobiq/react-components/commit/b617237820344964d9c323afdcd0bb37658f03a4))
- **core/useResizeObserver:** calculate width/height using borderBoxSize (includes padding and border) ([5f07c0a](https://github.com/koobiq/react-components/commit/5f07c0ad8c338baea9f8a71959ad07be11c18858))
- **core/useResizeObserverRefs:** add environment guard for ResizeObserver ([8b64277](https://github.com/koobiq/react-components/commit/8b6427736841a860d53eea46e35925f9b6544b19))
- **FormField:** set correct `data-slot` value ([cf137e6](https://github.com/koobiq/react-components/commit/cf137e63dd30968f27b77b8e85f4c9605b91bf77))
- **primitives/RadioGroup:** correct `data-readonly` attribute handling ([eccf3fd](https://github.com/koobiq/react-components/commit/eccf3fd787ffb055e6345b42319767256e1e7e16))
- **TimePicker,DateInput,DatePicker:** use text cursor for value input fields ([b7df733](https://github.com/koobiq/react-components/commit/b7df7331dd40c9214b7b324fb3772c46985c939b))

## [0.11.1](https://github.com/koobiq/react-components/compare/0.11.0...0.11.1) (2025-09-19)

### 🐞 Bug Fixes

- **FormControl:** do not pass `labelAlign/labelPlacement` to DOM ([acefbbd](https://github.com/koobiq/react-components/commit/acefbbde16d6c369f674e8cc570259f3988ee2d2))
- **Select:** prevent deselecting value in single mode (DS-4177) ([6baf0a6](https://github.com/koobiq/react-components/commit/6baf0a6e9bdd30da1ff5958c560c3fcc98a5b1b3))

## [0.11.0](https://github.com/koobiq/react-components/compare/0.10.0...0.11.0) (2025-09-18)

### 🚀 Features

- **components:** add `Form` component (DS-4142) ([e943bbc](https://github.com/koobiq/react-components/commit/e943bbc60cc857f6837b8adc405b7f311b90c7c1))

### 🐞 Bug Fixes

- **DateInput, TimePicker:** use system HighlightText for segment selection color ([39e9d56](https://github.com/koobiq/react-components/commit/39e9d567c605679b6f4ddac3b613db3a2da93ed5))

## [0.10.0](https://github.com/koobiq/react-components/compare/0.9.0...0.10.0) (2025-09-16)

### 🚀 Features

- **Menu, Select:** expand item clickable area on sides (DS-4197) ([aef4af0](https://github.com/koobiq/react-components/commit/aef4af0e5b655366f65ac8137c4049bc61f2891b))
- **Select:** add `noItemsText` prop to display content when no options are available (DS-4172) ([101e207](https://github.com/koobiq/react-components/commit/101e207306983a49f3b06f88f1455810e7c3d108))

### 🐞 Bug Fixes

- **Select:** do not fail when items change with a selected item (DS-4176) ([bb673b5](https://github.com/koobiq/react-components/commit/bb673b56adee36bd78155b73100f9fb674b7aaf3))

## [0.9.0](https://github.com/koobiq/react-components/compare/0.8.0...0.9.0) (2025-09-12)

### 🚀 Features

- **components:** support `validationBehavior` and `validate` props in form controls (DS-4170) ([3d11061](https://github.com/koobiq/react-components/commit/3d11061c1406692410777224b2f9733f9f5e4124))

### 🐞 Bug Fixes

- **components:** omit data-\* boolean attributes when value is false (DS-4185) ([b9df77d](https://github.com/koobiq/react-components/commit/b9df77d1d19da0e439584825d3dab9ace76c2266))

## [0.8.0](https://github.com/koobiq/react-components/compare/0.7.1...0.8.0) (2025-08-27)

### 🚀 Features

- **components:** support `labelPlacement` and `labelAlign` in fields (Input, Select, Textarea, etc.) (DS-4140) ([bf86f32](https://github.com/koobiq/react-components/commit/bf86f32c003c451bb75bf1adb4983799137b43a9))
- **FormControlLabel:** make component polymorphic ([bcdb005](https://github.com/koobiq/react-components/commit/bcdb00579fafc7e42d4e406f0ccc886d819173ce))
- **RadioGroup:** support `labelPlacement`/`labelAlign` and other field props (DS-4141) ([d12778e](https://github.com/koobiq/react-components/commit/d12778e04c6a7c83a356c478e05d8afbbd5e2d05))

## [0.7.1](https://github.com/koobiq/react-components/compare/0.7.0...0.7.1) (2025-08-26)

### 🐞 Bug Fixes

- **components:** correct label color for field ([7963b67](https://github.com/koobiq/react-components/commit/7963b675dbffbc53800ed072463157cb5b11b659))
- **components:** skip &nbsp; in label when field is not required ([0865a66](https://github.com/koobiq/react-components/commit/0865a661ced1d47b615abc9b0406e89461fe105f))
- **Textarea:** add `style` prop type declaration ([2247500](https://github.com/koobiq/react-components/commit/2247500e519326111fb321b92515e6e9d6cb8b8d))

## [0.7.0](https://github.com/koobiq/react-components/compare/0.6.0...0.7.0) (2025-08-25)

### 🚀 Features

- **Calendar:** add days view animation ([95ad99d](https://github.com/koobiq/react-components/commit/95ad99d4b2b3729220abc6217f9ce4e8c78a275a))

### 🐞 Bug Fixes

- **DatePicker:** refine popover styling and animation ([b332daa](https://github.com/koobiq/react-components/commit/b332daad3e699dc7ccec0880d45ff9f7c8b55d82))

## [0.6.0](https://github.com/koobiq/react-components/compare/0.5.1...0.6.0) (2025-08-22)

### ⚠ BREAKING CHANGES

- **Table:** extracted the table container into a new `TableContainer` component.

### 🚀 Features

- **Table:** add `TableContainer` component (DS-4133) ([c2cb730](https://github.com/koobiq/react-components/commit/c2cb73091155c239e90b43e9588d0dfaf39d503f))

## [0.5.1](https://github.com/koobiq/react-components/compare/0.5.0...0.5.1) (2025-08-21)

### 🐞 Bug Fixes

- **components:** adjust spacing for label, caption, and error in fields (DS-4108) ([381a2bf](https://github.com/koobiq/react-components/commit/381a2bf067b7f03daefbe21f9087cbf734ccc6d2))

## [0.5.0](https://github.com/koobiq/react-components/compare/0.4.0...0.5.0) (2025-08-20)

### 🚀 Features

- **components:** add `SearchInput` component (DS-4046) ([8a930e3](https://github.com/koobiq/react-components/commit/8a930e3673e0f323bc4f856162ce12dcc35fedbc))

## [0.4.0](https://github.com/koobiq/react-components/compare/0.3.1...0.4.0) (2025-08-19)

### ⚠ BREAKING CHANGES

- **Select:** the Select API has been updated to support multiple selection. This affects several props (`defaultSelectedKey`, `selectedKey`, `renderValue`, `onSelectionChange`) and may require changes in existing code.

### 🚀 Features

- **List:** add `List.Divider` component (DS-4117) ([1619b11](https://github.com/koobiq/react-components/commit/1619b11d8974385de0d4d71c54c3e068e4ac9214))
- **Select:** add multi-select support and update API ([f6bd7f0](https://github.com/koobiq/react-components/commit/f6bd7f011860ab526d59c0753d38d430c1b53249))

### 🐞 Bug Fixes

- **List:** correct background color for List.Item in multi-select state (DS-4120) ([1cd6d23](https://github.com/koobiq/react-components/commit/1cd6d234767ea8e5cf5d3a0bbd00d956657efdbd))
- **Table:** correct background color for Table.Row in multi-select state (DS-4121) ([46ec62b](https://github.com/koobiq/react-components/commit/46ec62b616bc5f9a41f35f98337835fa3b29be52))
- **useHideOverflowItems:** include 'use client' directive ([570658d](https://github.com/koobiq/react-components/commit/570658dfc7049ee78c1308430f201fa9bfa216c6))

## [0.3.1](https://github.com/koobiq/react-components/compare/0.3.0...0.3.1) (2025-08-15)

### 🐞 Bug Fixes

- **Button, IconButton:** add data attributes to customize buttons (DS-4107) ([104b67a](https://github.com/koobiq/react-components/commit/104b67a4337c05ab7466514d2435e33c32ca69fd))

## [0.3.0](https://github.com/koobiq/react-components/compare/0.2.2...0.3.0) (2025-08-14)

### 🚀 Features

- **core:** add `useHideOverflowItems` hook (DS-4047) ([c740d6c](https://github.com/koobiq/react-components/commit/c740d6cb06eacdc25d654274252f2e067d4a43ca))

### 🐞 Bug Fixes

- **core:** fix overriding tabIndex for `Button` ([47478e5](https://github.com/koobiq/react-components/commit/47478e5c5173fee56ca59537f23b02ed781fcc2c))
- **ListItemText:** change root element from div to span ([da8abad](https://github.com/koobiq/react-components/commit/da8abade8f0235491c7c3cb0064d1c6e208ab606))
- **Select:** block chevron interactivity while keeping custom addons interactive (DS-4086) ([2a538b7](https://github.com/koobiq/react-components/commit/2a538b74b53ca5987dfb9c5c80e8b28b13c66fa4))
- **Select:** prevent layout shift when placeholder switches to value ([fc427d6](https://github.com/koobiq/react-components/commit/fc427d6261b3e2eac96c235de20bf6bc6c609d50))
- **Select:** switch root from button to div[role="button"] ([7995065](https://github.com/koobiq/react-components/commit/7995065bf2c814449e4599e2943e8a16052285de))
- **Tag:** change remove button aria-label from "Close" to "Remove" ([3ccadd5](https://github.com/koobiq/react-components/commit/3ccadd5c6d2f85a813cd4053b8f03956499f601a))

## [0.2.2](https://github.com/koobiq/react-components/compare/0.2.1...0.2.2) (2025-08-07)

### 🐞 Bug Fixes

- **Input, Textarea, Select, DatePicker, TimePicker:** set correct background in invalid state ([7364627](https://github.com/koobiq/react-components/commit/73646275c077faf6829c2ebc4977c892a6dc6539))
- **TagGroup:** remove internal prefix from tag class names ([8f8c392](https://github.com/koobiq/react-components/commit/8f8c3922fafef9abc0c1f9f7c7bf75043905d1e8))
- **TimePicker:** remove `pointer-events: none` restriction on start addons ([7c6fcc7](https://github.com/koobiq/react-components/commit/7c6fcc7c6dd2d6cd1ed128692ee6fd83b8832362))

## [0.2.1](https://github.com/koobiq/react-components/compare/0.2.0...0.2.1) (2025-08-06)

### 🐞 Bug Fixes

- **components:** prevent double visual focus in fields ([e9629ae](https://github.com/koobiq/react-components/commit/e9629aecdd88642a67fd46528ca07cb0b1de70e6))

## [0.2.0](https://github.com/koobiq/react-components/compare/0.1.2...0.2.0) (2025-08-05)

### 🚀 Features

- **core:** add `isDefined` type guard util ([5f9ce9e](https://github.com/koobiq/react-components/commit/5f9ce9e25d0f0537652a84ff86857dd5bc67f5d4))

### 🐞 Bug Fixes

- **Select:** improve control markup for multiline state (DS-4063) ([1d350e2](https://github.com/koobiq/react-components/commit/1d350e27be7b39deb4dbe61aad7723d9864bc279))
- **Tag:** fix outline offset for focused state ([475edd8](https://github.com/koobiq/react-components/commit/475edd83204ac54a721f942909987972119f449c))

## [0.1.2](https://github.com/koobiq/react-components/compare/0.1.1...0.1.2) (2025-08-04)

### 🚀 Features

- **storybook:** add "status:deprecated" tag ([c7c351c](https://github.com/koobiq/react-components/commit/c7c351c6bc977edd27433d4fbe72cb1e405e9b07))

### 🐞 Bug Fixes

- **components/fields:** remove extra border/spacing offset (DS-4061) ([cc7cb2d](https://github.com/koobiq/react-components/commit/cc7cb2d3dab5ca0ff0bb5cd3a022ee8b43e39237))
- **TagGroup:** correct spacing between tags ([2a76a33](https://github.com/koobiq/react-components/commit/2a76a33e0bb2a76550c2dc5a30da62db3b016aad))

## [0.1.1](https://github.com/koobiq/react-components/compare/0.1.0...0.1.1) (2025-07-29)

### 🐞 Bug Fixes

- **components:** fix bouncing scrolling in pop-up windows (DS-4048) ([8888c8e](https://github.com/koobiq/react-components/commit/8888c8e502c9bc8d0e1ed9f0adb22cd4f8260c8a))

## [0.1.0](https://github.com/koobiq/react-components/compare/0.0.1...0.1.0) (2025-07-25)

### 🚀 Features

- **components:** add TimePicker component (DS-3911) ([3401b68](https://github.com/koobiq/react-components/commit/3401b687c46f507b93038d551a6f4ab3baa8189a))
- **components:** extend library component types based on React Aria (DS-4033) ([89b81aa](https://github.com/koobiq/react-components/commit/89b81aa3d5ae78edec6fd20f7b2abf8ede51d1d5))
- **DateInput:** add time mask (DS-4015) ([2e16977](https://github.com/koobiq/react-components/commit/2e16977cbcc5b3f2227c9d4287ced64c6878bb49))

### 🐞 Bug Fixes

- **Checkbox:** apply correct background for `invalid` state (DS-4016) ([d1ac84e](https://github.com/koobiq/react-components/commit/d1ac84e9000eb0a0af1c33224b4c720b11657530))

## [0.0.1](https://github.com/koobiq/react-components/compare/0.0.1-beta.38...0.0.1) (2025-07-22)

### 🚀 Features

- **components:** export `ListData`, `ListOptions`, `Locale` types ([9b24de4](https://github.com/koobiq/react-components/commit/9b24de462de21b62ced227b75b61cf9c3984d301))
- **core, primitives:** clean up structure and simplify deps (DS-4012) ([03bc43f](https://github.com/koobiq/react-components/commit/03bc43f3b6c8afe11550a4e6f83baa24cd686d8d))
- **RadioGroup, Radio:** add `isInvalid`, `isDisabled`, `isRequired` and `isReadOnly` (DS-4010) ([155f095](https://github.com/koobiq/react-components/commit/155f0957460d765f27900ad1b94ad068060ec126))

### 🐞 Bug Fixes

- **Button/IconButton:** correct prop types for Button and IconButton ([5e457b7](https://github.com/koobiq/react-components/commit/5e457b751dbe8f6bbec3feb37eaf090de6ce85b7))
- **Radio:** add `data-size` and `data-label-placement` attributes ([86b9ddf](https://github.com/koobiq/react-components/commit/86b9ddf9ea1e7e4b38c37f0c8dbf813a28eb2d1b))
- **Radio:** add `data-testid` prop type declaration ([981858b](https://github.com/koobiq/react-components/commit/981858b2742a50c0c6d1a7a50957ffdbf3d7ef3f))
- **Radio:** add `style` prop type declaration ([34abcc1](https://github.com/koobiq/react-components/commit/34abcc1cfdcf6bfdca4a6de01713b54d88be63e2))

## [0.0.1-beta.38](https://github.com/koobiq/react-components/compare/0.0.1-beta.37...0.0.1-beta.38) (2025-07-18)

### 🚀 Features

- **Calendar:** highlight invalid date (DS-3998) ([34810a1](https://github.com/koobiq/react-components/commit/34810a1326a0e9dd448a0fdd699d42438c369448))
- **components:** add DatePicker component (DS-3855) ([d3c4e13](https://github.com/koobiq/react-components/commit/d3c4e13e54bf84fbb58a1f159d74059c8fce3dea))
- **components:** bump `@koobiq/design-tokens` from 3.11.2 to 3.14.0 (DS-4001) ([660479f](https://github.com/koobiq/react-components/commit/660479f26b029e7f0b7a8da24475d75d23ddf0b6))
- **Toggle:** improve styling of the component (DS-4002) ([9140ddd](https://github.com/koobiq/react-components/commit/9140dddc51dee5a244663569f9b91092ffc7c213))

### 🐞 Bug Fixes

- **Calendar:** support style prop (DS-3999) ([bd5bf73](https://github.com/koobiq/react-components/commit/bd5bf733e22f2f71328601c34871ae5d0bcc6dbd))

## [0.0.1-beta.37](https://github.com/koobiq/react-components/compare/0.0.1-beta.36...0.0.1-beta.37) (2025-07-16)

### 🚀 Features

- **components/DateInput:** allow `caption` to accept ReactNode (DS-3993) ([64256f1](https://github.com/koobiq/react-components/commit/64256f1239257418fe3dfb6b23b17a2f88baf964))
- **InputNumber:** improve increment and decrement buttons behavior (DS-3996) ([5df62cb](https://github.com/koobiq/react-components/commit/5df62cb1d92030ac9185ee62561179c6d3fa56e2))

### 🐞 Bug Fixes

- **components/Radio:** exclude `caption` prop from `RadioProps` type (DS-3992) ([b0fcef9](https://github.com/koobiq/react-components/commit/b0fcef9e19453275013cc66c8ccb742c1271b800))
- **Input/DateInput/InputNumber/Select:** apply disabled state for addons (DS-3994) ([4c3876a](https://github.com/koobiq/react-components/commit/4c3876a9057d57642345d068861ccf4f4d37999d))

## [0.0.1-beta.36](https://github.com/koobiq/react-components/compare/0.0.1-beta.35...0.0.1-beta.36) (2025-07-16)

### 🐞 Bug Fixes

- **components:** correct `fullWidth` behavior for Input, Select, InputNumber, Textarea and DateInput (DS-3990) ([3ecb90e](https://github.com/koobiq/react-components/commit/3ecb90e2eb7cf92d1d8bb3adc272e5bf94fbc028))

## [0.0.1-beta.35](https://github.com/koobiq/react-components/compare/0.0.1-beta.34...0.0.1-beta.35) (2025-07-15)

### 🚀 Features

- **components/Menu:** add `isOpen`, deprecate `open` (DS-3979) ([031d750](https://github.com/koobiq/react-components/commit/031d750a11cdfe53d166b0e5a37dee0dad0f373f))
- **components/Modal:** add `isOpen`, deprecate `open` (DS-3977) ([2141746](https://github.com/koobiq/react-components/commit/2141746e34141e1245eadf78d6071a926ee7d4a3))
- **components/Popover:** add `isOpen`, deprecate `open` ([70c46ce](https://github.com/koobiq/react-components/commit/70c46cead17e4679564155e8e082fa06765f2391))
- **components/SidePanel:** add `isOpen`, deprecate `open` (DS-3978) ([e6b124d](https://github.com/koobiq/react-components/commit/e6b124dc4ef35f47852352b7e5cda70136baf888))
- **components/SidePanel:** add `placement`, deprecate `position` (DS-3981) ([f0381ff](https://github.com/koobiq/react-components/commit/f0381ff05e2c729687614303b28010887371302d))

### 🐞 Bug Fixes

- **components/Popover:** add `style` prop (DS-3986) ([398101c](https://github.com/koobiq/react-components/commit/398101c807b42f37eff98d26c8a8a31ff07272f5))
- **components:** restore focus trap in modal windows (DS-3987) ([e4e1c3e](https://github.com/koobiq/react-components/commit/e4e1c3ea8d074ab195c6e88780cc38d4436d56e4))

## [0.0.1-beta.34](https://github.com/koobiq/react-components/compare/0.0.1-beta.33...0.0.1-beta.34) (2025-07-11)

### 🐞 Bug Fixes

- **components/DateInput:** add 'use client' directive for client-side rendering ([d852bba](https://github.com/koobiq/react-components/commit/d852bbac0a65889ccabc826086868000b020f138))

## [0.0.1-beta.33](https://github.com/koobiq/react-components/compare/0.0.1-beta.32...0.0.1-beta.33) (2025-07-11)

### 🚀 Features

- **components:** add DateInput ([cd2c2d4](https://github.com/koobiq/react-components/commit/cd2c2d46956b84dd7bc51b67c52baf265ebc3146))

### 🐞 Bug Fixes

- **components/InputNumber:** fix types ([be4a628](https://github.com/koobiq/react-components/commit/be4a628ea4d07954f107137cd895f5a9e6b9081a))
- **components/Link:** fix types ([6a913a3](https://github.com/koobiq/react-components/commit/6a913a38c308069cae24e466f37d004c78727597))
- **components/RadioGroup:** fix types ([3c4872b](https://github.com/koobiq/react-components/commit/3c4872bd7394dadd55161ecb96248c0376bcd82a))
- **components/Textarea:** fix types ([431f617](https://github.com/koobiq/react-components/commit/431f617a20092da75465affce829ee3243f13e6e))

## [0.0.1-beta.32](https://github.com/koobiq/react-components/compare/0.0.1-beta.31...0.0.1-beta.32) (2025-07-08)

### 🚀 Features

- **components:** allow `errorMessage` and `caption` to accept ReactNode in Input, Textarea, Select, InputNumber ([394c662](https://github.com/koobiq/react-components/commit/394c66210ca297eec341eacd5ada66b9f0f1f01f))

### 🐞 Bug Fixes

- **components:** fix margins for caption and errorMessage blocks in Input, Textarea, Select, InputNumber ([4b971f7](https://github.com/koobiq/react-components/commit/4b971f781251b086933408c92e7a56ff01f76a8e))
- **components:** keep caption visible when `isValid` is true in Input, Textarea, Select, InputNumber ([232e17b](https://github.com/koobiq/react-components/commit/232e17b02a35e6707c30bcefc5615fe08dce4f39))

## [0.0.1-beta.31](https://github.com/koobiq/react-components/compare/0.0.1-beta.30...0.0.1-beta.31) (2025-07-07)

### 🚀 Features

- **components/Provider:** add `router` prop to support client-side routing ([1d861f4](https://github.com/koobiq/react-components/commit/1d861f460c62bf7e1bba4530b871a5253ab43c2b))
- **Input/InputNumber/Select/Textarea:** support logical props for React Aria integration ([01c1617](https://github.com/koobiq/react-components/commit/01c161792dc30c2f8347aad076d9259e339572ef))

## [0.0.1-beta.30](https://github.com/koobiq/react-components/compare/0.0.1-beta.29...0.0.1-beta.30) (2025-07-02)

### 🚀 Features

- implement unified deprecation handling for legacy props ([065b421](https://github.com/koobiq/react-components/commit/065b4212a7971d15ce2e967e3ffdf8da28b256c4))

## [0.0.1-beta.29](https://github.com/koobiq/react-components/compare/0.0.1-beta.28...0.0.1-beta.29) (2025-07-01)

### 🚀 Features

- **components/Badge:** replace label prop with children ([66e029b](https://github.com/koobiq/react-components/commit/66e029b3f611eeffe32de551f148d8020416750f))
- **components/Tooltip:** add isDisabled and isOpen props ([9e02ece](https://github.com/koobiq/react-components/commit/9e02ecec43a49c7382b45c00805467153ac7904c))

### 🐞 Bug Fixes

- **components/Tooltip:** allow SVG element as a valid trigger without type error ([4acdc3e](https://github.com/koobiq/react-components/commit/4acdc3e5576f64fca3292069fc6ebd571414c780))
- **components/Tooltip:** fix "WARN: A component changed from uncontrolled to controlled." ([c0402c1](https://github.com/koobiq/react-components/commit/c0402c107d2c18b915282b2b0d1697e54767c9b3))
- **components/Tooltip:** fix control element not triggering open ([def2ef8](https://github.com/koobiq/react-components/commit/def2ef8c6f118822f6cdb6996d8ee709ffa73ebb))

## [0.0.1-beta.28](https://github.com/koobiq/react-components/compare/0.0.1-beta.27...0.0.1-beta.28) (2025-06-30)

### ⚠ BREAKING CHANGES

- **components/Table:** remove `fullWidth` prop
- **icons:** remove IconSquareClipboard16

### 🚀 Features

- **components:** add experimental RouterProvider ([8f47ebc](https://github.com/koobiq/react-components/commit/8f47ebc4715d18afa9ee4932b356b0384c62211a))
- **icons:** add social icons and other new icons ([ab62397](https://github.com/koobiq/react-components/commit/ab6239779bcd2667ea2845faae3615ce32635388))

### 🐞 Bug Fixes

- **components/Table:** remove `fullWidth` prop ([bac6615](https://github.com/koobiq/react-components/commit/bac66151215075517654614756ff018ae4de76bd))

## [0.0.1-beta.27](https://github.com/koobiq/react-components/compare/0.0.1-beta.26...0.0.1-beta.27) (2025-06-25)

### 🚀 Features

- **components:** mark SkeletonBlock and SkeletonTypography as stable ([1f6e1b1](https://github.com/koobiq/react-components/commit/1f6e1b1fc3ef4cb53f320bd5782c667c2d2c24a3))

## [0.0.1-beta.26](https://github.com/koobiq/react-components/compare/0.0.1-beta.25...0.0.1-beta.26) (2025-06-25)

### 🚀 Features

- **components/Menu:** add `slotProps.list` for list customization ([675f6bd](https://github.com/koobiq/react-components/commit/675f6bd04f086456d21ae14223cfbebbd70d03c1))
- **components/Popover:** add `maxBlockSize` prop ([02dfa7c](https://github.com/koobiq/react-components/commit/02dfa7c6efd70a374006b57b09a87a250378e80f))
- **components/Toggle:** add isDisabled, isInvalid, isSelected, isReadOnly, defaultSelected ([1d74853](https://github.com/koobiq/react-components/commit/1d74853039c0723012df6f5e9b63953aedfee177))
- **components:** add `capitalizeFirstLetter` utility ([fa7c3a2](https://github.com/koobiq/react-components/commit/fa7c3a26d0b521e4ff112be8412f0b00fecd0249))
- **components:** add Calendar component ([f75b56f](https://github.com/koobiq/react-components/commit/f75b56f5bdbe8aee5a4c4a83349f9f954a448d53))
- **components:** export `useLocale` from the library ([66b16f8](https://github.com/koobiq/react-components/commit/66b16f80fb3ea5ad9f52e40e92a9435511b5a5ad))

### 🐞 Bug Fixes

- **components/Menu:** correct slotProps typing ([8634822](https://github.com/koobiq/react-components/commit/8634822f1f3e17d29ef605660977a74092cd228f))
- **components/Popover:** correct slotProps typing ([30b0cf4](https://github.com/koobiq/react-components/commit/30b0cf40e3db0a44a494fa26f4d4a63b51a5aa61))
- **components/Table:** refine component layout and fix CSS bugs ([922f1f8](https://github.com/koobiq/react-components/commit/922f1f81a623a2f7db650cc50525c0c6bfa14b7a))
- **components/Toggle:** add type declaration for `style` prop ([446402d](https://github.com/koobiq/react-components/commit/446402d7c093cb1c990b8496e9b51c83608188d2))

## [0.0.1-beta.25](https://github.com/koobiq/react-components/compare/0.0.1-beta.24...0.0.1-beta.25) (2025-06-16)

### 🚀 Features

- add Table component ([42cb2b7](https://github.com/koobiq/react-components/commit/42cb2b7a06f0ee871368efd3dc8535539ec19ce4))

### 🐞 Bug Fixes

- **components/TagGroup:** ensure client-side rendering with 'use client' directive ([ff63d14](https://github.com/koobiq/react-components/commit/ff63d14ab6dd5a2cdbe832166849bed647b0538b))

## [0.0.1-beta.24](https://github.com/koobiq/react-components/compare/0.0.1-beta.23...0.0.1-beta.24) (2025-06-10)

### 🚀 Features

- **components/Checkbox:** add isDisabled, isInvalid, isSelected, isReadOnly, isRequired, isIndeterminate, defaultSelected ([61a21bf](https://github.com/koobiq/react-components/commit/61a21bf6b093530be22ba25ffb0af51c19c7b676))
- **components/Checkbox:** add type declaration for `style` prop ([1f37414](https://github.com/koobiq/react-components/commit/1f37414b3560f639622badd08152b3a4cbcaaabb))
- **components/Container:** add `isFixed`, deprecate `fixed` ([e58b0e3](https://github.com/koobiq/react-components/commit/e58b0e3f7cadae534d22091e1ab64175484225a9))
- **components/Divider:** add helper data-attributes for customization ([c1c7536](https://github.com/koobiq/react-components/commit/c1c7536013140fc3c54ab00451e35f02f3867ce4))
- **components/SkeletonBlock:** mark the component as experimental ([184bb83](https://github.com/koobiq/react-components/commit/184bb836cd6004930ee04f521df9aacbfc35c16c))
- **components/SkeletonBlock:** update styles to match design system specs ([04669dd](https://github.com/koobiq/react-components/commit/04669ddf45a67ee42ded86ee39a325121b244f4e))
- **components/SkeletonTypography:** mark the component as experimental ([b534196](https://github.com/koobiq/react-components/commit/b534196fdc54a4975ab7137c2df8b014af10dec9))
- **components:** bump @koobiq/design-tokens from 3.12.1 to 3.13.2 ([4962229](https://github.com/koobiq/react-components/commit/4962229c90d3852c367859bdada21bc5caf5ba4b))

### 🐞 Bug Fixes

- **components/Checkbox:** correct `defaultSelected` behavior ([07f6726](https://github.com/koobiq/react-components/commit/07f67262e7f4ff194ec95d08264a947d6a251254))

## [0.0.1-beta.23](https://github.com/koobiq/react-components/compare/0.0.1-beta.22...0.0.1-beta.23) (2025-06-09)

### 🚀 Features

- **components/List:** enhance styling of disabled list item ([7307ec5](https://github.com/koobiq/react-components/commit/7307ec5b8f928c9160caf454e34d068fad787f70))

### 🐞 Bug Fixes

- **components/ButtonToggleGroup:** correct ts signature for `onSelectionChange` ([ba79281](https://github.com/koobiq/react-components/commit/ba79281dc88b345c30292d036ad19a1b652dbc68))
- **components/Tooltip:** correct custom class definition ([40c3d19](https://github.com/koobiq/react-components/commit/40c3d199e9b1a6562c01b81a3f07acf0a2e31b03))

## [0.0.1-beta.22](https://github.com/koobiq/react-components/compare/0.0.1-beta.21...0.0.1-beta.22) (2025-05-30)

### ⚠ BREAKING CHANGES

- **components/ButtonToggleGroup:** The "isBlock" prop is removed. Use "fullWidth" prop to replace it.

### 🚀 Features

- **components/Alert:** add `isCompact` & `isColored`, deprecate `compact` & `colored` ([05a9ad5](https://github.com/koobiq/react-components/commit/05a9ad57c35e844ef34132176f1ecdfdf4cb38e6))
- **components/Backdrop:** add `isOpen` prop, deprecate `open` ([1ba8b26](https://github.com/koobiq/react-components/commit/1ba8b2612ed5e6f910fbb289f37ccfa81636bb92))
- **components/Button/IconButton:** rethink logical prop naming ([8bb43c3](https://github.com/koobiq/react-components/commit/8bb43c3213abd5af10a5e3a544975c7e0b8f9aeb))
- **components/ButtonToggleGroup:** add `fullWidth`; remove `isBlock` ([#58](https://github.com/koobiq/react-components/issues/58)) ([2c802a8](https://github.com/koobiq/react-components/commit/2c802a88f162a5ee42d455d005d706957d841fbc))
- **components/Link:** add `allowVisited`; deprecate visitable ([0d9af52](https://github.com/koobiq/react-components/commit/0d9af52012320969a7bca4f583fdd6a0144ac7b7))
- **components/Link:** add `isDisabled`, `isVisitable`, `isPseudo`; deprecate disabled, visitable, pseudo ([96a3d45](https://github.com/koobiq/react-components/commit/96a3d45f9292afc399540606f0bc59ad615ae0a0))

## [0.0.1-beta.21](https://github.com/koobiq/react-components/compare/0.0.1-beta.20...0.0.1-beta.21) (2025-05-28)

### 🚀 Features

- **components:** add the `TagGroup` ([66c5d3e](https://github.com/koobiq/react-components/commit/66c5d3e18ae5144d352fd357d91ae5481bad4df6))
- **icons:** add `IconSquareClipboard16` and refine other icons ([1dd405f](https://github.com/koobiq/react-components/commit/1dd405f11267b42dd80041bf4ac4cf2d8452824e))

## [0.0.1-beta.20](https://github.com/koobiq/react-components/compare/0.0.1-beta.19...0.0.1-beta.20) (2025-05-26)

### 🐞 Bug Fixes

- **components/Menu.Header:** support merging of custom className ([#51](https://github.com/koobiq/react-components/issues/51)) ([13f1d2a](https://github.com/koobiq/react-components/commit/13f1d2a619510297ccb56e16c88fd0a9ea85a9e4))

## [0.0.1-beta.19](https://github.com/koobiq/react-components/compare/0.0.1-beta.18...0.0.1-beta.19) (2025-05-23)

### 🚀 Features

- **components:** add the `ButtonToggleGroup` and `ButtonToggle` components ([ceb10ad](https://github.com/koobiq/react-components/commit/ceb10ad045ca032c9d273a16e4be616f911385c6))

## [0.0.1-beta.18](https://github.com/koobiq/react-components/compare/0.0.1-beta.17...0.0.1-beta.18) (2025-05-21)

### 🐞 Bug Fixes

- **components/Checkbox,Radio,Toggle:** prevent controls from shrinking in flex containers ([5c30ac4](https://github.com/koobiq/react-components/commit/5c30ac4e3cb1250e08c80c52308a73a8620a325e))
- **components/Modal:** handle horizontal scrolling in dialog window ([64cf66a](https://github.com/koobiq/react-components/commit/64cf66a70422c1249637256d3285262d307888b0))

## [0.0.1-beta.17](https://github.com/koobiq/react-components/compare/0.0.1-beta.16...0.0.1-beta.17) (2025-05-15)

### 🚀 Features

- **components:** add experimental `Menu` component ([c11bd5f](https://github.com/koobiq/react-components/commit/c11bd5fcbbdf0561f278eab6cf12add7d50d14d3))

## [0.0.1-beta.16](https://github.com/koobiq/react-components/compare/0.0.1-beta.15...0.0.1-beta.16) (2025-05-13)

### 🐞 Bug Fixes

- **components/Modal:** fix a scroll ([1abd7e7](https://github.com/koobiq/react-components/commit/1abd7e79993d0ea0d8a9347ea48942088cef6ea6))

## [0.0.1-beta.15](https://github.com/koobiq/react-components/compare/0.0.1-beta.14...0.0.1-beta.15) (2025-05-12)

### 🚀 Features

- **icons:** improve the `IconShieldUser16` ([353a323](https://github.com/koobiq/react-components/commit/353a32381052779fa9c4671520378929d36c2c98))

### 🐞 Bug Fixes

- **components/Сheckbox/Radio/Toggle:** use <span> for VisuallyHidden ([47f808c](https://github.com/koobiq/react-components/commit/47f808c3d1d66ef77c4a4563bc18e7b25a6ed370))
- correct scroll layout for Checkbox, Radio and Toggle ([7237d25](https://github.com/koobiq/react-components/commit/7237d25d3b3d1a8782d927b82e91887c2f2c2603))

## [0.0.1-beta.14](https://github.com/koobiq/react-components/compare/0.0.1-beta.13...0.0.1-beta.14) (2025-05-06)

### 🚀 Features

- **components/Dialog:** import components via `Dialog.Header`, `Dialog.Body`, `Dialog.Footer` ([91fb292](https://github.com/koobiq/react-components/commit/91fb29263c444c145440f2e57ef65690e878b2f9))
- **components:** add the `Divider` component ([a84dfb5](https://github.com/koobiq/react-components/commit/a84dfb5c9c191ece144daa020aa96fa2bb061b6e))
- **primitives:** export common utilities ([ca659d9](https://github.com/koobiq/react-components/commit/ca659d9f2691f88dbafe188f0fe03065208a1177))

### 🐞 Bug Fixes

- **components/Typography:** deprecate `TypographyDisplayVariant` ([1f29252](https://github.com/koobiq/react-components/commit/1f292520c26d08159212d4aa5488911a57a5f159))

## [0.0.1-beta.13](https://github.com/koobiq/react-components/compare/0.0.1-beta.12...0.0.1-beta.13) (2025-04-28)

### 🚀 Features

- **components/Button:** migrate to react-aria `onPress` event ([96c8ed3](https://github.com/koobiq/react-components/commit/96c8ed3a746041dd8723c1f02d442e41603e7681))
- **components/Grid:** import subcomponents via Grid.Item ([501474c](https://github.com/koobiq/react-components/commit/501474c7019ec0a50426dd42e54de12be53eac61))
- **components/Link:** migrate to react-aria `onPress` event ([40885c7](https://github.com/koobiq/react-components/commit/40885c7073e553f514cf26c5ab54a1ca2f2b65e6))
- **components/List:** import components via `List.Item`, `List.Section`, `List.ItemText` ([f66baed](https://github.com/koobiq/react-components/commit/f66baed6c53308f605970847acbe02589a46ec81))
- **components/Modal:** import components via `Modal.Header`, `Modal.Body`, `Modal.Footer` ([6474c9f](https://github.com/koobiq/react-components/commit/6474c9ff8cfe78bd1aa9e5638b1bc92f1fa346db))
- **components/Popover:** import components via `Popover.Header`, `Popover.Body`, `Popover.Footer` ([f1c0d82](https://github.com/koobiq/react-components/commit/f1c0d822bf9c9a468cbd4e6eac172b0f37180a80))
- **components/Select:** import components via `Select.Item`, `Select.Section`, `Select.ItemText` ([092e6d2](https://github.com/koobiq/react-components/commit/092e6d265045d315d5b7d756af6d0d184f797dd1))
- **components/SidePanel:** import components via `SidePanel.Header`, `SidePanel.Body`, `SidePanel.Footer` ([6a00b0e](https://github.com/koobiq/react-components/commit/6a00b0e849419b9001b8c31c2328a0e62939df7a))
- **core:** add useDebounceCallback hook ([b84af37](https://github.com/koobiq/react-components/commit/b84af3705af5d0399c3cacdf67edddc558a4028b))

### 🐞 Bug Fixes

- **components/ListItem:** add common props (className, style, data-testid) ([7b9376c](https://github.com/koobiq/react-components/commit/7b9376c1978d33ecfba3df8deee860151e229988))

## [0.0.1-beta.12](https://github.com/koobiq/react-components/compare/0.0.1-beta.11...0.0.1-beta.12) (2025-04-18)

### 🚀 Features

- **components/Alert:** mark the component as stable ([f2f7316](https://github.com/koobiq/react-components/commit/f2f7316fc165464f8ccbd4323a92ed7c094e77a0))
- **components/Badge:** mark the component as stable ([56c3d89](https://github.com/koobiq/react-components/commit/56c3d8956d1e0ab1743e6fb0db77766751e1ce7f))
- **components/Container:** mark the component as stable ([6585478](https://github.com/koobiq/react-components/commit/65854788983495ca714023973175bd58b548b376))
- **components/FlexBox:** mark the component as stable ([599ddba](https://github.com/koobiq/react-components/commit/599ddbaf8cda56adc1635c2a2555b8ce915f01af))
- **components/Grid:** mark the component as stable ([3b521ee](https://github.com/koobiq/react-components/commit/3b521ee0fd9dee818f74a604f36f8c570eb6146c))

### 🐞 Bug Fixes

- **components/Popover:** resolve React warnings related to DOM attributes ([7dde183](https://github.com/koobiq/react-components/commit/7dde1832b35dd1f0aa276a73609b10c8f5eb1914))

## [0.0.1-beta.11](https://github.com/koobiq/react-components/compare/0.0.1-beta.10...0.0.1-beta.11) (2025-04-15)

### 🐞 Bug Fixes

- **components/Select:** improve CSS layout ([2a08e6a](https://github.com/koobiq/react-components/commit/2a08e6a983c4cde511d88decdef36453d8bbea66))

## [0.0.1-beta.10](https://github.com/koobiq/react-components/compare/0.0.1-beta.9...0.0.1-beta.10) (2025-04-15)

### 🚀 Features

- **components:** add experimental Select component ([ae4c746](https://github.com/koobiq/react-components/commit/ae4c746daf7622bcdb7c4acadae0f8bf58d2e4d1))
- **primitives/Button:** add data attributes for hovered, pressed, focused, disabled, and focus-visible ([5f0bad6](https://github.com/koobiq/react-components/commit/5f0bad6fc95be7b950608db4940a13d0ce3e6983))
- **primitives:** add useSelect hook ([9eb45c5](https://github.com/koobiq/react-components/commit/9eb45c58857c1fc6836e782472fb10b5acf3e23b))
- **templates/nextjs:** improve the template ([8be665b](https://github.com/koobiq/react-components/commit/8be665bfbaf21160799b64574662e03974727c24))
- **templates/vite:** improve the template ([2126e08](https://github.com/koobiq/react-components/commit/2126e08c2813421aed6971d6dfff8156da494ca3))

### 🐞 Bug Fixes

- **components/Button:** prevent hover and active styles when in progress ([42190b5](https://github.com/koobiq/react-components/commit/42190b5d5c0edda2446265c80f6ea47905972ed1))
- **components/Popover:** fix animation bug caused by key placement ([e0f6ea0](https://github.com/koobiq/react-components/commit/e0f6ea03f8e37f35af7e6d957c0ac81cb6d7840c))
- **components/Tooltip:** fix animation bug caused by key placement ([a913cac](https://github.com/koobiq/react-components/commit/a913cac368233d0b67011f48c36d1e3b6dfa12f0))

## [0.0.1-beta.9](https://github.com/koobiq/react-components/compare/0.0.1-beta.8...0.0.1-beta.9) (2025-04-10)

### 🚀 Features

- **components/FieldInputGroup:** add `start` and `end` support to slotProps ([a3569a5](https://github.com/koobiq/react-components/commit/a3569a58d6e2267f27bdbceda6adeca0805bd36d))
- **components/List:** support `autoFocus` prop for initial focus management ([528d261](https://github.com/koobiq/react-components/commit/528d26168fa9e2024763d5474180fca8239c2158))
- **components/Radio:** add animation for circle icon ([834f7be](https://github.com/koobiq/react-components/commit/834f7beb5d9193abcbd7e4062d70e03ef93b7d86))
- **primitives/Link:** support custom tabIndex ([25ce74b](https://github.com/koobiq/react-components/commit/25ce74ba6cf05040907b592b874f9875072030ad))

### 🐞 Bug Fixes

- **components/Input:** show not-allowed cursor when disabled ([448d1dd](https://github.com/koobiq/react-components/commit/448d1dd034a54bcbb872a96a3f6d309a739dea8c))
- **components/Link:** add outline for focus-visible state ([d8d6007](https://github.com/koobiq/react-components/commit/d8d60075253764fcfaf788636fd92624af7dfd4b))
- **components/Link:** prevent focus when disabled ([4f6e485](https://github.com/koobiq/react-components/commit/4f6e485161c3d6c2f029dc8d40a85653cfa7a706))
- **components/Popover:** ensure correct autofocus by positioning popover before animation starts ([d966ada](https://github.com/koobiq/react-components/commit/d966adac148b4c5fc778331425ac92ac85e0f120))

## [0.0.1-beta.8](https://github.com/koobiq/react-components/compare/0.0.1-beta.7...0.0.1-beta.8) (2025-04-07)

### 🚀 Features

- **components/Checkbox:** add animation for check icon ([216ed46](https://github.com/koobiq/react-components/commit/216ed46dd60167442503f6031a4892798d3f37d9))
- **components/Input:** add `group` support to slotProps ([241607f](https://github.com/koobiq/react-components/commit/241607f4bb71b580d9e01a5993c7e5dfda31cc06))
- **components:** add experimental AnimatedIcon component ([0ce8ee6](https://github.com/koobiq/react-components/commit/0ce8ee66ffb40b6159a17315743fb4ffe675ae52))
- **core:** add experimental `useRefs` hook ([2a4a654](https://github.com/koobiq/react-components/commit/2a4a654a447306825493f9f32851dd5f35ff9f35))
- **icons:** add IconDesktopMultipleO16, IconDesktopO16, IconDesktopPlusO16, IconCloudBadgeGlobe24 ([7ae21e9](https://github.com/koobiq/react-components/commit/7ae21e9ae374f73498213ca0ca58328e1c24c302))
- **icons:** improve existing icons ([6d869cc](https://github.com/koobiq/react-components/commit/6d869cc584c22846cc49ad52ea11b3ebece00ecd))

### 🐞 Bug Fixes

- **components/List:** improve styles ([758ddad](https://github.com/koobiq/react-components/commit/758ddad788a8aacbccf752f133dd00f42fb1f312))

## [0.0.1-beta.7](https://github.com/koobiq/react-components/compare/0.0.1-beta.6...0.0.1-beta.7) (2025-04-02)

### 🚀 Features

- **components/Modal:** add `shouldCloseOnInteractOutside` to ignore specific elements on outside click ([675f463](https://github.com/koobiq/react-components/commit/675f46302f9aa746db7214143ecbba701d0d5c9f))
- **components/Popover:** add `shouldCloseOnInteractOutside` prop to ignore specific elements on outside click ([5b28198](https://github.com/koobiq/react-components/commit/5b28198bf3fb4d2ca5a69237a026261984b23b7d))
- **components/SidePanel:** add `shouldCloseOnInteractOutside` prop to ignore specific elements on outside click ([b50828e](https://github.com/koobiq/react-components/commit/b50828e56f69ddf4cd9bdb4101dc8ec2254cfc7c))

## [0.0.1-beta.6](https://github.com/koobiq/react-components/compare/0.0.1-beta.5...0.0.1-beta.6) (2025-04-01)

### 🚀 Features

- **components/List:** add support for slotProps ([e109b6a](https://github.com/koobiq/react-components/commit/e109b6ac40d8d3ad78374aba7649dcf364463731))
- **components/Popover:** add `backdrop` support to slotProps ([66ff5a5](https://github.com/koobiq/react-components/commit/66ff5a53295ac0faf1e758c3a0242e71b052b9f4))
- **components/Popover:** support `containerPadding` between the popover and its container ([5510693](https://github.com/koobiq/react-components/commit/5510693205a991c903253a4d5ee1cbef0a8025c6))
- **components/Provider:** add `breakpointsFallback` to support SSR fallback for breakpoints ([0ee51ee](https://github.com/koobiq/react-components/commit/0ee51ee4504361c9a4d1dc69de116f0ac93ed88a))

### 🐞 Bug Fixes

- **components/Popover:** adapt `anchorRef` typing for React 19 ([7a85e8a](https://github.com/koobiq/react-components/commit/7a85e8a6400c48e4363610ad1150cdd1fcc6d822))
- **components/Tooltip:** adapt `anchorRef` typing for React 19 ([24bef72](https://github.com/koobiq/react-components/commit/24bef72b709e81df739d2d9e85f7debbeb5c2721))

## [0.0.1-beta.5](https://github.com/koobiq/react-components/compare/0.0.1-beta.4...0.0.1-beta.5) (2025-03-27)

### 🚀 Features

- **components/flex:** extend `flex` with the `colGap` and `rowGap` props ([21b31e8](https://github.com/koobiq/react-components/commit/21b31e82f5b8a399331f4a5af073868c7d7d4b82))
- **components/Typography:** add 'inherit' value to color prop ([d093483](https://github.com/koobiq/react-components/commit/d0934830b3394ee8905b99c8ef8643167943d376))
- **components:** add experimental FlexBox component ([9e9608a](https://github.com/koobiq/react-components/commit/9e9608a56750d6cf5e67fb466b3861c2786969e6))

### 🐞 Bug Fixes

- **primitives/core/components:** add 'use client' to relevant components and hooks ([e5bb7e5](https://github.com/koobiq/react-components/commit/e5bb7e562b06859b1919c0bb0ff8c8eef0f4747b))

## [0.0.1-beta.4](https://github.com/koobiq/react-components/compare/0.0.1-beta.3...0.0.1-beta.4) (2025-03-26)

### 🐞 Bug Fixes

- **components:** restore lost style.css during migration to Vite 6 ([45c25d2](https://github.com/koobiq/react-components/commit/45c25d2b90d4af4e54353741b5a85cc002cdc2fd))

## [0.0.1-beta.3](https://github.com/koobiq/react-components/compare/0.0.1-beta.2...0.0.1-beta.3) (2025-03-25)

### 🚀 Features

- **components/Tooltip:** add support for `portalContainer` ([e09d622](https://github.com/koobiq/react-components/commit/e09d622c659aa5315ba1eed1c8fd79ce9bdb3178))
- **components:** bump @koobiq/design-tokens from 3.11.2 to 3.12.1 ([e65e8fe](https://github.com/koobiq/react-components/commit/e65e8fea5262d04b2b59848aa45018c93705222b))
- **icons:** improve `IconMagnifyingGlassBadgeSparkles16` icon ([d69bec3](https://github.com/koobiq/react-components/commit/d69bec301c0e5ab2203f8f5da4ab9497b59f138d))

### 🐞 Bug Fixes

- **components/Tooltip:** extend and generalize types for the `control` prop ([128f826](https://github.com/koobiq/react-components/commit/128f8262c40bb755475e764c769cf51793c4cdce))

## [0.0.1-beta.2](https://github.com/koobiq/react-components/compare/0.0.1-beta.1...0.0.1-beta.2) (2025-03-24)

### 🚀 Features

- **components:** add experimental List component ([f72b5cf](https://github.com/koobiq/react-components/commit/f72b5cfae5428406e0ac0a5b22286a4de4577503))

## 0.0.1-beta.1 (2025-03-21)

- 🎉 first release!
