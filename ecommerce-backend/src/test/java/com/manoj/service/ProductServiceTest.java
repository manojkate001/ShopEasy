package com.manoj.service;

import com.manoj.dto.ProductRequest;
import com.manoj.exception.ResourceNotFoundException;
import com.manoj.mapper.ProductMapper;
import com.manoj.repository.CategoryRepository;
import com.manoj.repository.ProductRepository;
import com.manoj.entity.Product;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;

import java.math.BigDecimal;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ProductServiceTest {

    @Mock ProductRepository productRepository;
    @Mock CategoryRepository categoryRepository;
    @Mock ProductMapper productMapper;
    @InjectMocks ProductService productService;

    @Test
    void search_blankKeywordBecomesNull_pageSizeCapped_unknownSortFallsBackToId() {
        when(productRepository.search(any(), any(), any(), any(), any(Pageable.class)))
                .thenReturn(Page.<Product>empty());

        productService.search("   ", null, null, null, 0, 500, "hackerField", "desc");

        ArgumentCaptor<String> keyword = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Pageable> pageable = ArgumentCaptor.forClass(Pageable.class);
        verify(productRepository).search(keyword.capture(), isNull(), isNull(), isNull(), pageable.capture());

        assertThat(keyword.getValue()).isNull();
        assertThat(pageable.getValue().getPageSize()).isEqualTo(50);
        assertThat(pageable.getValue().getSort().getOrderFor("id")).isNotNull();
        assertThat(pageable.getValue().getSort().getOrderFor("hackerField")).isNull();
    }

    @Test
    void search_whitelistedSortField_isUsed() {
        when(productRepository.search(any(), any(), any(), any(), any(Pageable.class)))
                .thenReturn(Page.<Product>empty());

        productService.search("mouse", null, null, null, 0, 10, "price", "asc");

        ArgumentCaptor<Pageable> pageable = ArgumentCaptor.forClass(Pageable.class);
        verify(productRepository).search(eq("mouse"), isNull(), isNull(), isNull(), pageable.capture());
        Sort.Order order = pageable.getValue().getSort().getOrderFor("price");
        assertThat(order).isNotNull();
        assertThat(order.getDirection()).isEqualTo(Sort.Direction.ASC);
    }

    @Test
    void getById_notFound_throws() {
        when(productRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> productService.getById(99L))
                .isInstanceOf(ResourceNotFoundException.class)
                .hasMessageContaining("99");
    }

    @Test
    void create_unknownCategory_throwsAndSavesNothing() {
        when(categoryRepository.findById(7L)).thenReturn(Optional.empty());
        ProductRequest req = new ProductRequest("Mouse", "desc", new BigDecimal("799.00"), 5, null, 7L);

        assertThatThrownBy(() -> productService.create(req))
                .isInstanceOf(ResourceNotFoundException.class);

        verify(productRepository, never()).save(any());
    }
}