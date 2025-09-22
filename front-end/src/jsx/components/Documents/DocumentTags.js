import React from 'react';
import { Badge, Stack, Button, Card, Row, Col, OverlayTrigger, Tooltip } from 'react-bootstrap';
import { useSelector } from 'react-redux';
import './DocumentTags.css';

/**
 * Component to display document tags with different categories
 */
const DocumentTags = ({ document, onAnalyze, isLoading }) => {
  const { auth } = useSelector(state => state.auth);
  
  // Check if we have tags or AI categories to display
  const hasTags = document?.tags && document.tags.length > 0;
  const hasAiCategories = document?.aiCategories && 
    (document.aiCategories.documentType || 
     (document.aiCategories.topics && document.aiCategories.topics.length > 0) ||
     (document.aiCategories.entities && document.aiCategories.entities.length > 0) ||
     (document.aiCategories.keywords && document.aiCategories.keywords.length > 0));

  if (!hasTags && !hasAiCategories) {
    return (
      <Card className="mt-3 tag-card">
        <Card.Header className="d-flex justify-content-between align-items-center">
          <h6 className="mb-0">Document Tags</h6>
          <Button 
            size="sm" 
            variant="outline-primary"
            onClick={onAnalyze}
            disabled={isLoading}
          >
            {isLoading ? 'Analyzing...' : 'Generate Tags'}
          </Button>
        </Card.Header>
        <Card.Body className="text-center text-muted">
          <p>No tags have been generated for this document yet.</p>
          <p className="small">Click "Generate Tags" to analyze the document content and create intelligent tags.</p>
        </Card.Body>
      </Card>
    );
  }

  // Helper function to get badge variant based on tag category
  const getTagVariant = (category) => {
    switch (category) {
      case 'docType':
        return 'primary';
      case 'topic':
        return 'success';
      case 'entity':
        return 'info';
      case 'custom':
      default:
        return 'secondary';
    }
  };

  // Helper function to get tag icon based on category
  const getTagIcon = (category) => {
    switch (category) {
      case 'docType':
        return '📄';
      case 'topic':
        return '📌';
      case 'entity':
        return '🔍';
      case 'custom':
      default:
        return '🏷️';
    }
  };

  // Helper function to get category label
  const getCategoryLabel = (category) => {
    switch (category) {
      case 'docType':
        return 'Document Type';
      case 'topic':
        return 'Topics';
      case 'entity':
        return 'Entities';
      case 'custom':
        return 'Keywords';
      default:
        return category.charAt(0).toUpperCase() + category.slice(1);
    }
  };

  return (
    <Card className="mt-3 tag-card">
      <Card.Header className="d-flex justify-content-between align-items-center">
        <h6 className="mb-0">Document Tags</h6>
        <Button 
          size="sm" 
          variant="outline-primary"
          onClick={onAnalyze}
          disabled={isLoading}
        >
          {isLoading ? 'Analyzing...' : 'Refresh Tags'}
        </Button>
      </Card.Header>
      <Card.Body>
        {/* AI Categories Section */}
        {hasAiCategories && (
          <div className="mb-4">
            <Row className="ai-categories">
              {/* Document Type */}
              {document.aiCategories.documentType && (
                <Col xs={12} md={6} lg={3} className="mb-3">
                  <div className="category-group">
                    <h6 className="category-title">Document Type</h6>
                    <Badge 
                      bg="primary" 
                      className="ai-category-badge"
                    >
                      {document.aiCategories.documentType}
                    </Badge>
                  </div>
                </Col>
              )}
              
              {/* Topics */}
              {document.aiCategories.topics && document.aiCategories.topics.length > 0 && (
                <Col xs={12} md={6} lg={3} className="mb-3">
                  <div className="category-group">
                    <h6 className="category-title">Topics</h6>
                    <div className="tag-list">
                      {document.aiCategories.topics.map((topic, index) => (
                        <Badge 
                          key={`topic-${index}`} 
                          bg="success" 
                          className="ai-category-badge"
                        >
                          {topic}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </Col>
              )}
              
              {/* Entities */}
              {document.aiCategories.entities && document.aiCategories.entities.length > 0 && (
                <Col xs={12} md={6} lg={3} className="mb-3">
                  <div className="category-group">
                    <h6 className="category-title">Entities</h6>
                    <div className="tag-list">
                      {document.aiCategories.entities.map((entity, index) => (
                        <Badge 
                          key={`entity-${index}`} 
                          bg="info" 
                          className="ai-category-badge"
                        >
                          {entity}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </Col>
              )}
              
              {/* Keywords */}
              {document.aiCategories.keywords && document.aiCategories.keywords.length > 0 && (
                <Col xs={12} md={6} lg={3} className="mb-3">
                  <div className="category-group">
                    <h6 className="category-title">Keywords</h6>
                    <div className="tag-list">
                      {document.aiCategories.keywords.map((keyword, index) => (
                        <Badge 
                          key={`keyword-${index}`} 
                          bg="secondary" 
                          className="ai-category-badge"
                        >
                          {keyword}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </Col>
              )}
            </Row>
          </div>
        )}

        {/* Regular Tags Section */}
        {hasTags && (
          <div>
            <h6 className="mb-3">Tags</h6>
            <div className="tag-cloud">
              {document.tags.map((tag) => (
                <OverlayTrigger
                  key={tag._id}
                  placement="top"
                  overlay={
                    <Tooltip id={`tooltip-${tag._id}`}>
                      {getCategoryLabel(tag.category)} • Used {tag.frequency} times
                    </Tooltip>
                  }
                >
                  <Badge 
                    bg={getTagVariant(tag.category)} 
                    className="tag-badge me-2 mb-2"
                  >
                    <span className="tag-icon">{getTagIcon(tag.category)}</span> {tag.name}
                  </Badge>
                </OverlayTrigger>
              ))}
            </div>
          </div>
        )}
      </Card.Body>
    </Card>
  );
};

export default DocumentTags;
