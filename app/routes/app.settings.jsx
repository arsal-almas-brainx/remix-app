import { useLoaderData, useFetcher } from "react-router";
import { authenticate } from "../shopify.server";
import { useAppBridge } from "@shopify/app-bridge-react";
import { useEffect, useRef } from "react";

const NAMESPACE = "app_settings";
const FIELDS = [
  { key: "announcement_message", label: "Announcement Message", placeholder: "e.g. Free shipping on orders over $50!" },
  { key: "support_email", label: "Support Email", placeholder: "e.g. support@mystore.com" },
  { key: "banner_color", label: "Banner Color", placeholder: "e.g. #FF5733" },
  { key: "store_tagline", label: "Store Tagline", placeholder: "e.g. Quality products, fast delivery" },
];

export const loader = async ({ request }) => {
  const { admin } = await authenticate.admin(request);

  const response = await admin.graphql(`
    #graphql
    query getShopMetafields {
      shop {
        id
        name
        email
        metafields(namespace: "${NAMESPACE}", first: 10) {
          edges {
            node {
              key
              value
              updatedAt
            }
          }
        }
      }
    }
  `);

  const data = await response.json();
  const shop = data.data.shop;
  const metafields = {};
  shop.metafields.edges.forEach(({ node }) => {
    metafields[node.key] = { value: node.value, updatedAt: node.updatedAt };
  });

  return { shopId: shop.id, shopName: shop.name, shopEmail: shop.email, metafields };
};

export const action = async ({ request }) => {
  const { admin } = await authenticate.admin(request);
  const formData = await request.formData();

  const metafieldsInput = FIELDS.map((field) => ({
    namespace: NAMESPACE,
    key: field.key,
    value: formData.get(field.key) || "",
    type: "single_line_text_field",
    ownerId: null,
  }));

  const response = await admin.graphql(
    `#graphql
    mutation saveShopMetafields($metafields: [MetafieldsSetInput!]!) {
      metafieldsSet(metafields: $metafields) {
        metafields {
          key
          value
          updatedAt
        }
        userErrors {
          field
          message
        }
      }
    }`,
    {
      variables: {
        metafields: metafieldsInput.map((m) => ({
          namespace: m.namespace,
          key: m.key,
          value: m.value,
          type: m.type,
          ownerId: formData.get("shopId"),
        })),
      },
    }
  );

  const data = await response.json();
  const errors = data.data.metafieldsSet.userErrors;
  if (errors.length > 0) {
    return { error: errors.map((e) => e.message).join(", ") };
  }

  return { success: true };
};

export default function SettingsPage() {
  const { shopId, shopName, shopEmail, metafields } = useLoaderData();
  const fetcher = useFetcher();
  const shopify = useAppBridge();
  const formRef = useRef(null);

  const isSaving = fetcher.state !== "idle";

  const handleSave = () => {
    if (formRef.current) {
      fetcher.submit(formRef.current, { method: "POST" });
    }
  };

  useEffect(() => {
    if (fetcher.data?.success) {
      shopify.toast.show("Settings saved successfully!");
    }
    if (fetcher.data?.error) {
      shopify.toast.show(fetcher.data.error, { isError: true });
    }
  }, [fetcher.data, shopify]);

  return (
    <s-page heading="Store Settings">
      <s-section
        slot="aside"
        heading="About this page"
      >
        <s-paragraph>
          These settings are saved as <s-text emphasis="bold">Metafields</s-text> directly
          on your Shopify Shop object via the Admin GraphQL API.
        </s-paragraph>
        <s-paragraph>
          No external database needed — data lives inside Shopify itself.
        </s-paragraph>
        <s-stack direction="block" gap="tight">
          <s-text>🏪 Store: {shopName}</s-text>
          <s-text>✉️ Email: {shopEmail}</s-text>
          <s-text>📦 Namespace: <s-text emphasis="bold">{NAMESPACE}</s-text></s-text>
        </s-stack>
      </s-section>

      <s-section heading="App Settings">
        <form ref={formRef} method="POST">
          <input type="hidden" name="shopId" value={shopId} />
          <s-stack direction="block" gap="base">
            {FIELDS.map((field) => (
              <s-stack key={field.key} direction="block" gap="tight">
                <s-text emphasis="bold">{field.label}</s-text>
                <input
                  name={field.key}
                  defaultValue={metafields[field.key]?.value || ""}
                  placeholder={field.placeholder}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    borderRadius: "6px",
                    border: "1px solid #ccc",
                    fontSize: "14px",
                    boxSizing: "border-box",
                  }}
                />
                {metafields[field.key]?.updatedAt && (
                  <s-text tone="subdued">
                    Last saved:{" "}
                    {new Date(metafields[field.key].updatedAt).toLocaleString()}
                  </s-text>
                )}
              </s-stack>
            ))}

            <s-button
              onClick={handleSave}
              {...(isSaving ? { loading: true } : {})}
            >
              Save Settings
            </s-button>
          </s-stack>
        </form>
      </s-section>

      {Object.keys(metafields).length > 0 && (
        <s-section heading="Current Saved Values (Raw from Shopify API)">
          <s-box
            padding="base"
            borderWidth="base"
            borderRadius="base"
            background="subdued"
          >
            <pre style={{ margin: 0, fontSize: "13px" }}>
              <code>{JSON.stringify(metafields, null, 2)}</code>
            </pre>
          </s-box>
        </s-section>
      )}
    </s-page>
  );
}
