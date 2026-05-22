import { useLoaderData, useFetcher } from "react-router";
import { authenticate } from "../shopify.server";
import { useAppBridge } from "@shopify/app-bridge-react";
import { useEffect } from "react";

export const loader = async ({ request }) => {
  const { admin } = await authenticate.admin(request);

  const response = await admin.graphql(`
    #graphql
    query getProducts {
      products(first: 20) {
        edges {
          node {
            id
            title
            status
            handle
            totalInventory
            priceRangeV2 {
              minVariantPrice {
                amount
                currencyCode
              }
            }
            featuredImage {
              url
              altText
            }
          }
        }
      }
    }
  `);

  const data = await response.json();
  return { products: data.data.products.edges.map((e) => e.node) };
};

export const action = async ({ request }) => {
  const { admin } = await authenticate.admin(request);
  const formData = await request.formData();
  const productId = formData.get("productId");

  const response = await admin.graphql(
    `#graphql
    mutation deleteProduct($id: ID!) {
      productDelete(input: { id: $id }) {
        deletedProductId
        userErrors {
          field
          message
        }
      }
    }`,
    { variables: { id: productId } }
  );

  const data = await response.json();
  const errors = data.data.productDelete.userErrors;
  if (errors.length > 0) {
    return { error: errors[0].message };
  }
  return { deletedId: productId };
};

export default function ProductsPage() {
  const { products } = useLoaderData();
  const fetcher = useFetcher();
  const shopify = useAppBridge();

  const isDeleting = fetcher.state !== "idle";

  useEffect(() => {
    if (fetcher.data?.deletedId) {
      shopify.toast.show("Product deleted successfully!");
    }
    if (fetcher.data?.error) {
      shopify.toast.show(fetcher.data.error, { isError: true });
    }
  }, [fetcher.data, shopify]);

  const handleDelete = (productId, title) => {
    if (confirm(`Are you sure you want to delete "${title}"?`)) {
      fetcher.submit({ productId }, { method: "POST" });
    }
  };

  return (
    <s-page heading="Product Manager">
      <s-section heading={`All Products (${products.length})`}>
        {products.length === 0 ? (
          <s-paragraph>No products found in this store.</s-paragraph>
        ) : (
          <s-stack direction="block" gap="base">
            {products.map((product) => (
              <s-box
                key={product.id}
                padding="base"
                borderWidth="base"
                borderRadius="base"
                background="subdued"
              >
                <s-stack direction="inline" gap="base">
                  {product.featuredImage && (
                    <img
                      src={product.featuredImage.url}
                      alt={product.featuredImage.altText || product.title}
                      style={{
                        width: "60px",
                        height: "60px",
                        objectFit: "cover",
                        borderRadius: "6px",
                      }}
                    />
                  )}
                  <s-stack direction="block" gap="tight">
                    <s-heading>{product.title}</s-heading>
                    <s-stack direction="inline" gap="base">
                      <s-badge
                        tone={product.status === "ACTIVE" ? "success" : "warning"}
                      >
                        {product.status}
                      </s-badge>
                      <s-text>
                        {product.priceRangeV2.minVariantPrice.amount}{" "}
                        {product.priceRangeV2.minVariantPrice.currencyCode}
                      </s-text>
                      <s-text>
                        Inventory: {product.totalInventory ?? "N/A"}
                      </s-text>
                    </s-stack>
                  </s-stack>
                  <s-stack direction="inline" gap="tight">
                    <s-button
                      variant="tertiary"
                      onClick={() =>
                        shopify.intents.invoke?.("edit:shopify/Product", {
                          value: product.id,
                        })
                      }
                    >
                      Edit
                    </s-button>
                    <s-button
                      tone="critical"
                      onClick={() => handleDelete(product.id, product.title)}
                      {...(isDeleting ? { loading: true } : {})}
                    >
                      Delete
                    </s-button>
                  </s-stack>
                </s-stack>
              </s-box>
            ))}
          </s-stack>
        )}
      </s-section>
    </s-page>
  );
}
