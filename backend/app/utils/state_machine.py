"""
State Machine Utilities - Order state transitions
Investor Note: Enforced state transitions ensure data integrity
"""
from typing import Optional, List
from ..models.order import OrderStatus, VALID_TRANSITIONS, StatusHistoryItem
from datetime import datetime

class StateMachineError(Exception):
    """Invalid state transition"""
    pass

def can_transition(current_status: OrderStatus, new_status: OrderStatus) -> bool:
    """Check if state transition is valid"""
    valid_next = VALID_TRANSITIONS.get(current_status, [])
    return new_status in valid_next

def transition_order(
    current_status: OrderStatus,
    new_status: OrderStatus,
    reason: Optional[str] = None,
    metadata: Optional[dict] = None
) -> StatusHistoryItem:
    """
    Validate and create state transition record.
    Raises StateMachineError if transition is invalid.
    """
    if not can_transition(current_status, new_status):
        raise StateMachineError(
            f"Invalid transition: {current_status} -> {new_status}. "
            f"Valid transitions: {VALID_TRANSITIONS.get(current_status, [])}"
        )
    
    return StatusHistoryItem(
        status=new_status,
        timestamp=datetime.utcnow(),
        reason=reason,
        metadata=metadata
    )

def get_terminal_statuses() -> List[OrderStatus]:
    """Get list of terminal (final) statuses"""
    return [
        OrderStatus.APPROVED,
        OrderStatus.FAILED,
        OrderStatus.EXPIRED
    ]

def is_terminal(status: OrderStatus) -> bool:
    """Check if status is terminal (no more transitions)"""
    return status in get_terminal_statuses()
