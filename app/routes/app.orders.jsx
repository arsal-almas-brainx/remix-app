import { useLoaderData } from "react-router";
import { authenticate } from "../shopify.server";

export const loader = async ({ request }) => {
  const { admin } = await authenticate.admin(request);

  const response = await admin.graphql(`
    #graphql
    query getOrders {
      orders(first: 25, sortKey: CREATED_AT, reverse: true) {
        edges {
          node {
            id
            name
            createdAt
            displayFinancialStatus
            displayFulfillmentStatus
            totalPriceSet {
              shopMoney {
                amount
                currencyCode
              }
            }
            customer {
              firstName
              lastName
              email
            }
            lineItems(first: 3) {
              edges {
                node {
                  title
                  quantity
                }
              }
            }
          }
        }
      }
    }
  `);

  const data = await response.json();
  return { orders: data.data.orders.edges.map((e) => e.node) };
};

function getFinancialTone(status) {
  switch (status) {
    case "PAID": return "success";
    case "PENDING": return "warning";
    case "REFUNDED":
    case "VOIDED": return "critical";
    default: return "info";
  }
}

function getFulfillmentTone(status) {
  switch (status) {
    case "FULFILLED": return "success";
    case "UNFULFILLED": return "warning";
    case "PARTIALLY_FULFILLED": return "info";
    default: return "info";
  }
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function OrdersPage() {
  const { orders } = useLoaderData();

  return (
    <s-page heading="Orders">
      <s-section heading={`Recent Orders (${orders.length})`}>
        {orders.length === 0 ? (
          <s-paragraph>No orders found in this store.</s-paragraph>
        ) : (
          <s-stack direction="block" gap="base">
            {orders.map((order) => {
              const customerName = order.customer
                ? `${order.customer.firstName || ""} ${order.customer.lastName || ""}`.trim()
                : "Guest";
              const customerEmail = order.customer?.email || "—";
              const items = order.lineItems.edges.map((e) => e.node);

              return (
                <s-box
                  key={order.id}
                  padding="base"
                  borderWidth="base"
                  borderRadius="base"
                  background="subdued"
                >
                  <s-stack direction="block" gap="tight">
                    <s-stack direction="inline" gap="base">
                      <s-heading>{order.name}</s-heading>
                      <s-badge tone={getFinancialTone(order.displayFinancialStatus)}>
                        {order.displayFinancialStatus}
                      </s-badge>
                      <s-badge tone={getFulfillmentTone(order.displayFulfillmentStatus)}>
                        {order.displayFulfillmentStatus}
                      </s-badge>
                      <s-text>
                        {order.totalPriceSet.shopMoney.amount}{" "}
                        {order.totalPriceSet.shopMoney.currencyCode}
                      </s-text>
                    </s-stack>

                    <s-stack direction="inline" gap="base">
                      <s-text>👤 {customerName}</s-text>
                      <s-text>✉️ {customerEmail}</s-text>
                      <s-text>🕐 {formatDate(order.createdAt)}</s-text>
                    </s-stack>

                    <s-stack direction="inline" gap="tight">
                      <s-text>Items: </s-text>
                      {items.map((item, i) => (
                        <s-badge key={i} tone="info">
                          {item.title} × {item.quantity}
                        </s-badge>
                      ))}
                      {order.lineItems.edges.length >= 3 && (
                        <s-text>…and more</s-text>
                      )}
                    </s-stack>
                  </s-stack>
                </s-box>
              );
            })}
          </s-stack>
        )}
      </s-section>
    </s-page>
  );
}
