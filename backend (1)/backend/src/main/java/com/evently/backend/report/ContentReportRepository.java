package com.evently.backend.report;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface ContentReportRepository extends JpaRepository<ContentReport, Long>,
        JpaSpecificationExecutor<ContentReport> {
    @Override
    @EntityGraph(attributePaths = {"reporter", "reviewedBy"})
    Page<ContentReport> findAll(Specification<ContentReport> spec, Pageable pageable);
}
