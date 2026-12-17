package com.manoj.service;

import com.manoj.dto.*;
import com.manoj.entity.*;
import com.manoj.exception.BadRequestException;
import com.manoj.exception.ResourceNotFoundException;
import com.manoj.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
@RequiredArgsConstructor
public class OrderService {

    private final OrderRepository orderRepository;
    private final CartRepository cartRepository;
    private final UserRepository userRepository;
    private final ProductRepository productRepository;

    // ---------- customer ----------

    @Transactional
    public OrderResponse checkout(String email, CheckoutRequest request) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        Cart cart = cartRepository.findByUserIdWithItems(user.getId())
                .orElseThrow(() -> new BadRequestException("Cart is empty"));
        if (cart.getItems().isEmpty()) {
            throw new BadRequestException("Cart is empty");
        }

        Order order = Order.builder()
                .user(user)
                .status(OrderStatus.PENDING)
                .shippingAddress(request.shippingAddress().trim())
                .totalAmount(BigDecimal.ZERO)
                .build();

        BigDecimal total = BigDecimal.ZERO;
        for (CartItem ci : cart.getItems()) {
            Product p = ci.getProduct();
            // atomic: only succeeds if enough stock is still there
            if (productRepository.decreaseStock(p.getId(), ci.getQuantity()) == 0) {
                throw new BadRequestException("Insufficient stock for '" + p.getName() + "'");
            }
            order.getItems().add(OrderItem.builder()
                    .order(order).product(p)
                    .quantity(ci.getQuantity())
                    .priceAtPurchase(p.getPrice())
                    .build());
            total = total.add(p.getPrice().multiply(BigDecimal.valueOf(ci.getQuantity())));
        }
        order.setTotalAmount(total);

        Order saved = orderRepository.save(order);
        cart.getItems().clear();   // empty the cart after a successful checkout
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> myOrders(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        // myOrders
        return orderRepository.findByUserIdWithItems(user.getId())
                .stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public OrderResponse myOrder(String email, Long id) {
        return toResponse(findOwned(email, id));
    }

    @Transactional
    public OrderResponse cancelMyOrder(String email, Long id) {
        Order order = findOwned(email, id);
        if (order.getStatus() != OrderStatus.PENDING) {
            throw new BadRequestException("Only pending orders can be cancelled");
        }
        cancel(order);
        return toResponse(order);
    }

    // ---------- admin ----------

    @Transactional(readOnly = true)
    public PageResponse<OrderResponse> adminList(OrderStatus status, int page, int size) {
        Pageable pageable = PageRequest.of(page, Math.min(size, 50), Sort.by("createdAt").descending());
        Page<Order> result = (status == null)
                ? orderRepository.findAll(pageable)
                : orderRepository.findByStatus(status, pageable);
        return PageResponse.from(result.map(this::toResponse));
    }

    @Transactional(readOnly = true)
    public OrderResponse adminGet(Long id) {
        // adminGet
        return toResponse(orderRepository.findByIdWithDetails(id)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found: " + id)));
    }

    @Transactional
    public OrderResponse adminUpdateStatus(Long id, OrderStatus newStatus) {
        Order order = orderRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found: " + id));

        boolean allowed = switch (newStatus) {
            case SHIPPED -> order.getStatus() == OrderStatus.PAID;
            case DELIVERED -> order.getStatus() == OrderStatus.SHIPPED;
            case CANCELLED -> order.getStatus() == OrderStatus.PENDING || order.getStatus() == OrderStatus.PAID;
            default -> false;   // PAID is set only by the payment flow (Step 8)
        };
        if (!allowed) {
            throw new BadRequestException("Cannot change order from " + order.getStatus() + " to " + newStatus);
        }

        if (newStatus == OrderStatus.CANCELLED) {
            cancel(order);
        } else {
            order.setStatus(newStatus);
        }
        return toResponse(order);
    }

    // ---------- helpers ----------

    private void cancel(Order order) {
        for (OrderItem item : order.getItems()) {
            productRepository.increaseStock(item.getProduct().getId(), item.getQuantity());
        }
        order.setStatus(OrderStatus.CANCELLED);
    }

    private Order findOwned(String email, Long id) {
        // findOwned
        return orderRepository.findByIdWithDetails(id)
                .filter(o -> o.getUser().getEmail().equals(email))
                .orElseThrow(() -> new ResourceNotFoundException("Order not found: " + id));
    }

    private OrderResponse toResponse(Order o) {
        List<OrderItemResponse> items = o.getItems().stream()
                .map(i -> new OrderItemResponse(i.getProduct().getId(), i.getProduct().getName(),
                        i.getQuantity(), i.getPriceAtPurchase(),
                        i.getPriceAtPurchase().multiply(BigDecimal.valueOf(i.getQuantity()))))
                .toList();
        return new OrderResponse(o.getId(), o.getStatus(), o.getTotalAmount(),
                o.getShippingAddress(), o.getCreatedAt(), items);
    }
}