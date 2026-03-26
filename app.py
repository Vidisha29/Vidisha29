import streamlit as st
from PIL import Image
from io import BytesIO
import generator

st.set_page_config(
    page_title="Instagram Post Generator",
    page_icon="📸",
    layout="wide",
)

# ── Page header ──────────────────────────────────────────────────────────────
st.title("📸 Instagram Post Generator")
st.markdown(
    "_Aesthetic Amazon affiliate posts — Pinterest-style overlays with handwritten fonts & flower decorations_"
)
st.markdown("---")

# ── Layout: sidebar inputs | main output ─────────────────────────────────────
col_left, col_right = st.columns([1, 2], gap="large")

with col_left:
    st.subheader("🖼️ Product Details")

    uploaded = st.file_uploader(
        "Product / Lifestyle Photo",
        type=["jpg", "jpeg", "png", "webp"],
        help="Best results with a well-lit photo where the product fills most of the frame.",
    )

    product_name = st.text_input(
        "Product Name *",
        placeholder="e.g.  Hazelnut Latte Kit",
    )
    tagline = st.text_input(
        "Tagline / Title *",
        placeholder="e.g.  Coffee Time!",
        help="Short & punchy — 2 to 4 words work best.",
    )
    category = st.text_input(
        "Category",
        placeholder="e.g.  Coffee, Tech, Beauty",
        value="Product",
    )
    price = st.text_input(
        "Price (optional)",
        placeholder="e.g.  24.99",
    )
    cta = st.text_input(
        "Call to Action",
        value="Link in bio",
    )

    st.markdown("---")
    st.subheader("🎨 Style Variants")
    v1 = st.checkbox("🌸  Warm Aesthetic  (closest to reference)", value=True)
    v2 = st.checkbox("✨  Minimal Modern", value=True)
    v3 = st.checkbox("🔥  Bold & Energetic", value=True)

    gen_btn = st.button(
        "✨  Generate Posts",
        type="primary",
        use_container_width=True,
    )

# ── Output area ───────────────────────────────────────────────────────────────
with col_right:
    if gen_btn:
        if not uploaded or not product_name.strip() or not tagline.strip():
            st.error("Please upload a photo and fill in **Product Name** + **Tagline**.")
        else:
            img = Image.open(uploaded)
            variants = []
            if v1:
                variants.append((1, "🌸 Warm Aesthetic"))
            if v2:
                variants.append((2, "✨ Minimal Modern"))
            if v3:
                variants.append((3, "🔥 Bold & Energetic"))

            if not variants:
                st.warning("Select at least one style variant above.")
            else:
                cols = st.columns(len(variants))
                style_labels = {
                    1: "🌸 Warm Aesthetic",
                    2: "✨ Minimal Modern",
                    3: "🔥 Bold & Energetic",
                }

                for i, (vnum, vname) in enumerate(variants):
                    with cols[i]:
                        with st.spinner(f"Generating {vname}…"):
                            result = generator.generate_post(
                                img,
                                product_name.strip(),
                                tagline.strip(),
                                category.strip(),
                                price.strip(),
                                cta.strip(),
                                vnum,
                            )
                        st.image(
                            result,
                            caption=vname,
                            use_container_width=True,
                        )
                        buf = BytesIO()
                        result.save(buf, "JPEG", quality=95)
                        st.download_button(
                            label="⬇️  Download",
                            data=buf.getvalue(),
                            file_name=f"instagram_post_v{vnum}.jpg",
                            mime="image/jpeg",
                            key=f"dl_{vnum}",
                            use_container_width=True,
                        )
    else:
        st.info("👈  Fill in the details and click **Generate Posts**")

        with st.expander("💡  Tips for best results"):
            st.markdown(
                """
                - Use a **clear, well-lit lifestyle photo** — the product should fill most of the frame
                - Keep taglines **short & punchy**: *Coffee Goals*, *Must Have!*, *Game Changer*
                - For Amazon products, mention the key benefit in 2–3 words
                - All 3 variants use the same info but apply a different visual style
                - Download all 3 and pick the one that fits your brand best
                - 1:1 (square) source photos give the cleanest results
                """
            )

        with st.expander("🎨  Variant overview"):
            st.markdown(
                """
                | Variant | Style | Best for |
                |---------|-------|----------|
                | 🌸 Warm Aesthetic | Dashed white outline, golden bubble, tilted Pacifico title, flower scatter | Food, beauty, lifestyle |
                | ✨ Minimal Modern | Double border frame, category pill badge, centred layout | Tech, home, fashion |
                | 🔥 Bold & Energetic | Accent dashed frame, "NEW!" badge, large arrow, vivid accent | Gadgets, trending items |
                """
            )
